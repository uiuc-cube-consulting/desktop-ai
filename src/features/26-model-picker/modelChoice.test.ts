import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_CONFIG, type AppConfig } from '@/lib/config';
import { loadSavedChoice, resolveChatModel, saveChoice } from './modelChoice';

const GB = 1024 ** 3;
const cfg: AppConfig = {
  ...DEFAULT_CONFIG,
  chatModel: 'qwen3:8b',
  chatModelSmall: 'qwen3:4b',
  chatModelsAllowed: ['qwen3:14b'],
  smallModelMaxRamGb: 16,
};

describe('resolveChatModel', () => {
  it('uses the RAM-based default when nothing is saved', () => {
    expect(resolveChatModel(cfg, 8 * GB, null)).toEqual({
      model: 'qwen3:4b',
      source: 'auto',
      staleSaved: false,
    });
    expect(resolveChatModel(cfg, 32 * GB, null).model).toBe('qwen3:8b');
  });

  it('uses the saved choice when it is still allowed', () => {
    expect(resolveChatModel(cfg, 8 * GB, 'qwen3:8b')).toEqual({
      model: 'qwen3:8b',
      source: 'saved',
      staleSaved: false,
    });
    expect(resolveChatModel(cfg, 32 * GB, 'qwen3:14b').model).toBe('qwen3:14b');
  });

  it('falls back to the RAM default when the saved choice is no longer allowed', () => {
    const removed = { ...cfg, chatModelsAllowed: [] };
    expect(resolveChatModel(removed, 32 * GB, 'qwen3:14b')).toEqual({
      model: 'qwen3:8b',
      source: 'auto',
      staleSaved: true,
    });
  });
});

describe('saved choice storage', () => {
  // Tests run without a browser, so give them an in-memory localStorage.
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, String(v)),
      removeItem: (k: string) => void store.delete(k),
      clear: () => store.clear(),
    });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('round-trips and clears', () => {
    expect(loadSavedChoice()).toBeNull();
    saveChoice('qwen3:4b');
    expect(loadSavedChoice()).toBe('qwen3:4b');
    saveChoice(null);
    expect(loadSavedChoice()).toBeNull();
  });
});
