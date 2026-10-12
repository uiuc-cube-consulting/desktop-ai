import { describe, expect, it } from 'vitest';
import { linkCitations } from './Markdown';

describe('linkCitations', () => {
  it('links valid citation numbers', () => {
    expect(linkCitations('Acme opens 5 stores [1][2].', 2)).toBe(
      'Acme opens 5 stores [[1]](#cite-1)[[2]](#cite-2).',
    );
  });
  it('drops numbers with no matching source', () => {
    expect(linkCitations('See [3].', 2)).toBe('See .');
  });
  it('leaves markdown links and footnote definitions alone', () => {
    expect(linkCitations('[1](http://x) and [1]: note', 1)).toBe('[1](http://x) and [1]: note');
  });
});
