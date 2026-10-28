// #16: tests for the chat_models_allowed key. If config.test.ts already exists,
// paste these describe blocks into it instead of adding a new file.
import { describe, expect, it } from 'vitest';
import { allowedChatModels, DEFAULT_CONFIG, parseAllowedModels, parseConfig } from './config';

describe('parseConfig: chat_models_allowed', () => {
  it('is optional and defaults to an empty list', () => {
    const cfg = parseConfig([{ key: 'chat_model', value: 'qwen3:8b' }]);
    expect(cfg.chatModelsAllowed).toEqual([]);
  });

  it('accepts a valid jsonb array', () => {
    const cfg = parseConfig([{ key: 'chat_models_allowed', value: ['qwen3:14b', 'llama3.2:3b'] }]);
    expect(cfg.chatModelsAllowed).toEqual(['qwen3:14b', 'llama3.2:3b']);
  });

  it('accepts a JSON string holding an array', () => {
    const cfg = parseConfig([{ key: 'chat_models_allowed', value: '["qwen3:14b"]' }]);
    expect(cfg.chatModelsAllowed).toEqual(['qwen3:14b']);
  });

  it('drops invalid entries and duplicates, keeps valid ones', () => {
    const cfg = parseConfig([
      {
        key: 'chat_models_allowed',
        value: ['qwen3:14b', 42, '', '  ', 'bad model; rm -rf', 'qwen3:14b', ' phi4 '],
      },
    ]);
    expect(cfg.chatModelsAllowed).toEqual(['qwen3:14b', 'phi4']);
  });

  it('ignores non-array values', () => {
    for (const value of ['qwen3:14b', 5, null, { a: 1 }, 'not json [']) {
      const cfg = parseConfig([{ key: 'chat_models_allowed', value }]);
      expect(cfg.chatModelsAllowed).toEqual([]);
    }
  });

  it('caps the list length', () => {
    const many = Array.from({ length: 50 }, (_, i) => `model${i}`);
    expect(parseAllowedModels(many)).toHaveLength(10);
  });

  it('does not mutate DEFAULT_CONFIG', () => {
    parseConfig([{ key: 'chat_models_allowed', value: ['qwen3:14b'] }]);
    expect(DEFAULT_CONFIG.chatModelsAllowed).toEqual([]);
  });
});

describe('allowedChatModels', () => {
  it('lists chat_model, chat_model_small, then extras, deduped', () => {
    const cfg = parseConfig([{ key: 'chat_models_allowed', value: ['qwen3:14b', 'qwen3:8b'] }]);
    expect(allowedChatModels(cfg)).toEqual(['qwen3:8b', 'qwen3:4b', 'qwen3:14b']);
  });
});
