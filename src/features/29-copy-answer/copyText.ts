import type { Source } from '@/lib/types';

/**
 * Same pattern as linkCitations in src/components/Markdown.tsx, so copy and display agree:
 * [1] or grouped [1, 3] (1–2 digit numbers), not markdown links like [1](url).
 * The leading group also catches the spaces before a marker ("grew [1]." → "grew.").
 */
const CITATION = /([ \t]*)\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g;

/** Splits out fenced and inline code so citation stripping never touches code. */
const CODE = /(```[\s\S]*?```|`[^`\n]*`)/g;

/** The marker useChat adds to an answer the user stopped; it isn't part of the answer. */
const STOPPED = /\s*_\(stopped\)_\s*$/;

function stripCitations(text: string): string {
  return text.replace(
    CITATION,
    (whole: string, space: string, _list: string, offset: number, all: string) => {
      // Like linkCitations: "[1]: …" at the start of a line is a footnote definition, not a citation.
      const start = offset + space.length;
      const lineStart = start === 0 || all[start - 1] === '\n';
      if (lineStart && all[offset + whole.length] === ':') return whole;
      return '';
    },
  );
}

function sourceLine(s: Source): string {
  return s.kind === 'drive' ? `- [${s.title}](${s.url})` : `- ${s.title}`;
}

/**
 * Turns an assistant answer into clean text for the clipboard:
 * citation markers and the "(stopped)" marker removed, and a Sources list appended
 * (links for Drive files only).
 */
export function copyText(markdown: string, sources: Source[] = []): string {
  const cleaned = markdown
    .replace(STOPPED, '')
    .split(CODE)
    .map((part, i) => (i % 2 === 1 ? part : stripCitations(part)))
    .join('')
    .trimEnd();

  if (sources.length === 0) return cleaned;
  return `${cleaned}\n\nSources:\n${sources.map(sourceLine).join('\n')}`;
}
