import { describe, expect, it } from 'vitest';
import { keywordsFromQuestion, parseQueries } from './queryRewrite';

const Q = 'What did the client say about pricing in the interviews?';

describe('parseQueries', () => {
  it('parses a clean JSON array', () => {
    expect(parseQueries('["pricing", "interview notes"]', Q)).toEqual([
      'pricing',
      'interview notes',
    ]);
  });

  it('parses JSON inside code fences and chatter', () => {
    const reply =
      'Sure! Here you go:\n```json\n["client pricing", "interview notes", "survey"]\n```';
    expect(parseQueries(reply, Q)).toEqual(['client pricing', 'interview notes', 'survey']);
  });

  it('ignores <think> blocks', () => {
    expect(parseQueries('<think>hmm ["no"]</think>["pricing"]', Q)).toEqual(['pricing']);
  });

  it('falls back to bulleted / numbered lines', () => {
    expect(
      parseQueries('Queries:\n1. pricing model\n- "interview notes"\n* survey results', Q),
    ).toEqual(['pricing model', 'interview notes', 'survey results']);
  });

  it('dedupes case-insensitively and caps at 3', () => {
    expect(parseQueries('["a b", "A B", "c", "d", "e"]', Q)).toEqual(['a b', 'c', 'd']);
  });

  it('drops sentence-length junk and falls back to question keywords', () => {
    const junk =
      '["I think you should search for documents about the pricing that the client mentioned"]';
    expect(parseQueries(junk, Q)).toEqual(keywordsFromQuestion(Q));
  });

  it('falls back on empty reply', () => {
    expect(parseQueries('', Q)).toEqual(['client say about pricing']);
  });
});
