import { describe, expect, it } from 'vitest';
import { fakeFetch, jsonResponse, ndjsonResponse } from '@/test/fakes';
import { OllamaClient } from '@/lib/ollama';
import { ensureModels, type ModelStatus } from './modelManager';

describe('ensureModels', () => {
  it('pulls only missing models and reports progress', async () => {
    const f = fakeFetch({
      '/api/tags': () => jsonResponse({ models: [{ name: 'nomic-embed-text:latest' }] }),
      '/api/pull': () =>
        ndjsonResponse([{ status: 'downloading', total: 10, completed: 5 }, { status: 'success' }]),
    });
    const seen: ModelStatus[] = [];
    const ok = await ensureModels(
      new OllamaClient('http://o', f),
      ['qwen3:8b', 'nomic-embed-text'],
      (s) => seen.push(s),
    );
    expect(ok).toBe(true);
    expect(f.calls.filter((c) => c.url.endsWith('/api/pull'))).toHaveLength(1);
    expect(seen.find((s) => s.model === 'nomic-embed-text')!.state).toBe('present');
    expect(seen.at(-1)).toEqual({ model: 'qwen3:8b', state: 'done' });
    expect(seen.some((s) => s.progress?.fraction === 0.5)).toBe(true);
  });

  it('reports errors without throwing', async () => {
    const f = fakeFetch({
      '/api/tags': () => jsonResponse({ models: [] }),
      '/api/pull': () => ndjsonResponse([{ error: 'pull model manifest: file does not exist' }]),
    });
    const seen: ModelStatus[] = [];
    expect(
      await ensureModels(new OllamaClient('http://o', f), ['bad:tag'], (s) => seen.push(s)),
    ).toBe(false);
    expect(seen.at(-1)!.state).toBe('error');
  });
});
