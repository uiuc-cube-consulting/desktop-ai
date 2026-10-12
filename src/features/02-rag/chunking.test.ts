import { describe, expect, it } from 'vitest';
import { chunkExchange, chunkNote, chunkText } from './chunking';

describe('chunkText', () => {
  it('returns nothing for blank input', () => {
    expect(chunkText('   \n\n ')).toEqual([]);
  });

  it('keeps short text as one chunk', () => {
    expect(chunkText('hello world')).toEqual(['hello world']);
  });

  it('never exceeds maxChars', () => {
    const text = Array.from({ length: 40 }, (_, i) => `Paragraph ${i}. ` + 'word '.repeat(30)).join(
      '\n\n',
    );
    const chunks = chunkText(text, { maxChars: 400, overlapChars: 50 });
    expect(chunks.length).toBeGreaterThan(5);
    for (const c of chunks) expect(c.length).toBeLessThanOrEqual(400);
  });

  it('splits giant unbroken strings', () => {
    const chunks = chunkText('x'.repeat(5000), { maxChars: 1000, overlapChars: 100 });
    expect(chunks.every((c) => c.length <= 1000)).toBe(true);
    expect(chunks.join('').replace(/\n/g, '').length).toBeGreaterThanOrEqual(5000);
  });

  it('overlaps consecutive chunks', () => {
    const paras = Array.from({ length: 6 }, (_, i) => `P${i} ` + 'abc '.repeat(60));
    const chunks = chunkText(paras.join('\n\n'), { maxChars: 500, overlapChars: 80 });
    for (let i = 1; i < chunks.length; i++) {
      const tail = chunks[i - 1]!.slice(-80);
      expect(chunks[i]!.startsWith(tail)).toBe(true);
    }
  });

  it('rejects overlap >= max', () => {
    expect(() => chunkText('a', { maxChars: 10, overlapChars: 10 })).toThrow();
  });
});

describe('chunkExchange / chunkNote', () => {
  it('formats a Q/A and strips citation markers', () => {
    const [c] = chunkExchange('Pricing', 'What tiers?', 'Three tiers [1][2].');
    expect(c).toBe('Chat: Pricing\nQ: What tiers?\nA: Three tiers .');
  });

  it('labels notes with category and title', () => {
    expect(chunkNote('Scope', 'scope', 'In scope: X')[0]).toBe(
      'Project note (scope): Scope\n\nIn scope: X',
    );
  });
});
