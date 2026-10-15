import { describe, expect, it } from 'vitest';
import { GAP, pickChunks, relevantExcerpt } from './excerpt';

// A deterministic "embedding": how often each topic word appears.
const TOPICS = ['pricing', 'stores', 'weather'];
function fakeEmbedder() {
  const calls: string[][] = [];
  return {
    calls,
    embed: async (_model: string, input: string[]) => {
      calls.push(input);
      return input.map((t) => [...TOPICS.map((w) => t.toLowerCase().split(w).length - 1), 0.01]);
    },
  };
}

const filler = (topic: string, n: number) =>
  Array.from(
    { length: n },
    (_, i) => `Paragraph ${i} about ${topic} and nothing else of note.`,
  ).join('\n\n');
// The answer sits deep inside a long document, far past the first 4,000 characters.
const doc = [
  filler('weather', 60),
  'Pricing decision: raise drip coffee by $0.25; pricing review in March.',
  filler('weather', 60),
].join('\n\n');

describe('relevantExcerpt', () => {
  it('returns short text whole without embedding anything', async () => {
    const e = fakeEmbedder();
    const out = await relevantExcerpt(
      { embedder: e, embedModel: 'm' },
      { text: 'short', question: 'pricing?', maxChars: 4000 },
    );
    expect(out).toBe('short');
    expect(e.calls).toHaveLength(0);
  });

  it('finds the relevant passage deep in a long file, within the budget', async () => {
    expect(doc.length).toBeGreaterThan(6000);
    const e = fakeEmbedder();
    const out = await relevantExcerpt(
      { embedder: e, embedModel: 'm' },
      { text: doc, question: 'What did we decide on pricing?', maxChars: 1500 },
    );
    expect(out).toContain('raise drip coffee by $0.25');
    expect(out.length).toBeLessThanOrEqual(1500);
    expect(doc.startsWith(out.slice(0, 40))).toBe(false); // not just the start of the file
  });

  it('caches chunk vectors, so a second question only embeds the question', async () => {
    const store = new Map<string, string>();
    const cache = {
      get: async (k: string) => store.get(k) ?? null,
      put: async (k: string, v: string) => void store.set(k, v),
    };
    const e = fakeEmbedder();
    const deps = { embedder: e, embedModel: 'nomic', cache };
    const opts = { text: doc, question: 'pricing?', maxChars: 1500, cacheKey: 'f1:2026-10-01' };
    await relevantExcerpt(deps, opts);
    expect([...store.keys()]).toEqual(['f1:2026-10-01:vectors:nomic:500']);
    e.calls.length = 0;
    await relevantExcerpt(deps, { ...opts, question: 'stores?' });
    expect(e.calls).toEqual([['stores?']]);
  });
});

describe('pickChunks', () => {
  it('keeps the best chunks in document order, marking gaps', () => {
    const out = pickChunks(['a0', 'b1', 'c2', 'd3'], [0.9, 0.1, 0.2, 0.8], 2 * (2 + GAP.length));
    expect(out).toBe(`a0${GAP}d3`);
  });

  it('joins adjacent chunks without a gap marker', () => {
    expect(pickChunks(['a0', 'b1', 'c2'], [0.9, 0.8, 0.1], 100)).toContain('a0\nb1');
  });
});
