import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KEEP_LAST, recentTokensPerSecond, recordTokensPerSecond } from './perfStats';

describe('recent tokens/sec', () => {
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

  it('is null before any answers', () => {
    expect(recentTokensPerSecond('qwen3:8b')).toBeNull();
  });

  it('averages per model', () => {
    recordTokensPerSecond('qwen3:8b', 10);
    recordTokensPerSecond('qwen3:8b', 20);
    recordTokensPerSecond('qwen3:4b', 50);
    expect(recentTokensPerSecond('qwen3:8b')).toEqual({ average: 15, count: 2 });
    expect(recentTokensPerSecond('qwen3:4b')).toEqual({ average: 50, count: 1 });
  });

  it('keeps only the most recent answers', () => {
    for (let i = 1; i <= KEEP_LAST + 5; i++) recordTokensPerSecond('m', i);
    const r = recentTokensPerSecond('m');
    expect(r?.count).toBe(KEEP_LAST);
    expect(r?.average).toBe(10.5); // 6..15
  });

  it('ignores missing and nonsense values', () => {
    recordTokensPerSecond('m', null);
    recordTokensPerSecond('m', 0);
    recordTokensPerSecond('m', -3);
    recordTokensPerSecond('m', Number.NaN);
    expect(recentTokensPerSecond('m')).toBeNull();
  });

  it('survives corrupted storage', () => {
    localStorage.setItem('cube.tokens_per_second.v1', '{not json');
    expect(recentTokensPerSecond('m')).toBeNull();
    recordTokensPerSecond('m', 12);
    expect(recentTokensPerSecond('m')).toEqual({ average: 12, count: 1 });
  });
});
