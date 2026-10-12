import { describe, expect, it } from 'vitest';
import { fakeFetch, jsonResponse, ndjsonResponse } from '@/test/fakes';
import { OllamaClient, readNdjson, sameModel, stripThinking } from './ollama';

describe('readNdjson', () => {
  it('handles lines split across chunks', async () => {
    const res = ndjsonResponse([{ a: 1 }, { b: 2 }, { c: 3 }], 10);
    const out: unknown[] = [];
    for await (const x of readNdjson(res.body!)) out.push(x);
    expect(out).toEqual([{ a: 1 }, { b: 2 }, { c: 3 }]);
  });
});

describe('OllamaClient', () => {
  it('reports not running when unreachable', async () => {
    const c = new OllamaClient('http://x', (async () => {
      throw new TypeError('connection refused');
    }) as typeof fetch);
    expect(await c.version()).toBeNull();
  });

  it('streams chat tokens and computes tokens/sec', async () => {
    const f = fakeFetch({
      '/api/chat': () =>
        ndjsonResponse([
          { message: { content: 'Hel' } },
          { message: { content: 'lo [1]' } },
          { done: true, eval_count: 50, eval_duration: 2e9 },
        ]),
    });
    const tokens: string[] = [];
    const { text, stats } = await new OllamaClient('http://o', f).chatStream({
      model: 'qwen3:8b',
      messages: [{ role: 'user', content: 'hi' }],
      onToken: (t) => tokens.push(t),
    });
    expect(tokens).toEqual(['Hel', 'lo [1]']);
    expect(text).toBe('Hello [1]');
    expect(stats.tokensPerSecond).toBe(25);
    const body = JSON.parse(String(f.calls[0]!.init!.body));
    expect(body.think).toBe(false);
  });

  it('reports pull progress', async () => {
    const f = fakeFetch({
      '/api/pull': () =>
        ndjsonResponse([
          { status: 'pulling manifest' },
          { status: 'downloading', total: 100, completed: 40 },
          { status: 'success' },
        ]),
    });
    const seen: (number | null)[] = [];
    await new OllamaClient('http://o', f).pull('qwen3:8b', (p) => seen.push(p.fraction));
    expect(seen).toEqual([null, 0.4, null]);
  });

  it('surfaces pull errors', async () => {
    const f = fakeFetch({ '/api/pull': () => ndjsonResponse([{ error: 'model not found' }]) });
    await expect(new OllamaClient('http://o', f).pull('nope')).rejects.toThrow('model not found');
  });

  it('embeds and checks counts', async () => {
    const f = fakeFetch({ '/api/embed': () => jsonResponse({ embeddings: [[1, 2]] }) });
    expect(await new OllamaClient('http://o', f).embed('m', ['a'])).toEqual([[1, 2]]);
    await expect(new OllamaClient('http://o', f).embed('m', ['a', 'b'])).rejects.toThrow();
  });

  it('lists models and matches :latest', async () => {
    const f = fakeFetch({
      '/api/tags': () => jsonResponse({ models: [{ name: 'nomic-embed-text:latest' }] }),
    });
    expect(await new OllamaClient('http://o', f).hasModel('nomic-embed-text')).toBe(true);
    expect(sameModel('qwen3:8b', 'qwen3:4b')).toBe(false);
  });

  it('strips think blocks', () => {
    expect(stripThinking('<think>reasoning</think>\nAnswer')).toBe('Answer');
    expect(stripThinking('<think>unterminated')).toBe('');
  });
});
