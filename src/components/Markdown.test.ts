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
    expect(linkCitations('[1](http://x)', 1)).toBe('[1](http://x)');
    expect(linkCitations('[1]: a footnote', 1)).toBe('[1]: a footnote');
  });
  it('links grouped citations and drops invalid numbers in the group', () => {
    expect(linkCitations('Five stores [1, 4, 9].', 4)).toBe(
      'Five stores [[1]](#cite-1)[[4]](#cite-4).',
    );
  });
  it('links a citation followed by a colon mid-sentence', () => {
    expect(linkCitations('Two stand out [2][3]:', 3)).toBe(
      'Two stand out [[2]](#cite-2)[[3]](#cite-3):',
    );
  });
});
