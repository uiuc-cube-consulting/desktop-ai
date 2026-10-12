import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CONFIG,
  isAppVersionSupported,
  parseConfig,
  pickChatModel,
  requiredModels,
} from './config';
import { compareVersions } from './version';

const GB = 1024 ** 3;

describe('parseConfig', () => {
  it('maps rows onto config', () => {
    const cfg = parseConfig([
      { key: 'chat_model', value: 'qwen3:14b' },
      { key: 'embed_model', value: 'nomic-embed-text' },
      { key: 'min_app_version', value: '0.2.0' },
      { key: 'retrieval_match_count', value: 12 },
    ]);
    expect(cfg.chatModel).toBe('qwen3:14b');
    expect(cfg.minAppVersion).toBe('0.2.0');
    expect(cfg.retrievalMatchCount).toBe(12);
    expect(cfg.chatModelSmall).toBe(DEFAULT_CONFIG.chatModelSmall);
  });

  it('ignores unknown keys and invalid values', () => {
    const cfg = parseConfig([
      { key: 'nope', value: 'x' },
      { key: 'chat_model', value: 'rm -rf /; qwen' },
      { key: 'chat_model_small', value: 42 },
      { key: 'retrieval_match_count', value: -1 },
      { key: 'min_app_version', value: 'latest' },
    ]);
    expect(cfg).toEqual(DEFAULT_CONFIG);
  });
});

describe('model choice', () => {
  it('uses the small model under 16 GB', () => {
    expect(pickChatModel(DEFAULT_CONFIG, 8 * GB)).toBe('qwen3:4b');
  });
  it('uses the big model at 16 GB (allowing for reported-memory slack)', () => {
    expect(pickChatModel(DEFAULT_CONFIG, 15.7 * GB)).toBe('qwen3:8b');
    expect(pickChatModel(DEFAULT_CONFIG, 32 * GB)).toBe('qwen3:8b');
  });
  it('requires chat + embed models', () => {
    expect(requiredModels(DEFAULT_CONFIG, 32 * GB)).toEqual(['qwen3:8b', 'nomic-embed-text']);
  });
});

describe('versions', () => {
  it('compares dotted versions', () => {
    expect(compareVersions('0.10.0', '0.9.9')).toBe(1);
    expect(compareVersions('v1.0', '1.0.0')).toBe(0);
    expect(compareVersions('1.0.0-beta', '1.0.1')).toBe(-1);
  });
  it('enforces min_app_version', () => {
    expect(isAppVersionSupported('0.1.0', { ...DEFAULT_CONFIG, minAppVersion: '0.2.0' })).toBe(
      false,
    );
    expect(isAppVersionSupported('0.2.0', { ...DEFAULT_CONFIG, minAppVersion: '0.2.0' })).toBe(
      true,
    );
  });
});
