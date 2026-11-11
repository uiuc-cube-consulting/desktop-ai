// Long pastes (meeting notes, transcripts) become attachments instead of going into the
// message box (#90). Inserting hundreds of KB into a <textarea> froze the app for ~20 s in
// the browser's own editing code, so big pastes are intercepted before they reach it.

/** A paste longer than this many lines becomes an attachment. */
export const PASTE_MAX_LINES = 20;
/** …or longer than this many characters (one huge line counts too). */
export const PASTE_MAX_CHARS = 2_000;
/** Hard cap per attachment, so one paste can't bloat the database row. ~1 MB of text. */
export const ATTACHMENT_MAX_CHARS = 1_000_000;

export interface PastedText {
  kind: 'pasted_text';
  text: string;
}

/** Number of lines, without allocating an array (pastes can be thousands of lines). */
export function countLines(text: string, stopAfter = Infinity): number {
  if (!text) return 0;
  let lines = 1;
  for (let i = text.indexOf('\n'); i !== -1 && lines <= stopAfter; i = text.indexOf('\n', i + 1)) {
    if (i < text.length - 1) lines++;
  }
  return lines;
}

/** Should this paste become an attachment rather than go into the box? */
export function shouldAttach(text: string): boolean {
  return text.length > PASTE_MAX_CHARS || countLines(text, PASTE_MAX_LINES) > PASTE_MAX_LINES;
}

export function chipLabel(text: string): string {
  const n = countLines(text);
  return `Pasted text · ${n.toLocaleString('en-US')} ${n === 1 ? 'line' : 'lines'}`;
}

/**
 * File attachment metadata stored in messages.attachments. No text field —
 * file contents are read on the laptop and never uploaded to Supabase.
 */
export interface FileAttachment {
  kind: 'file';
  name: string;
  mime: string;
  size: number;
}

/** Any attachment saved with a message. */
export type Attachment = PastedText | FileAttachment;

/** Read attachments back from the database, dropping anything malformed. */
export function parseAttachments(raw: unknown): Attachment[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((a): a is Attachment => {
    if (!a || typeof a !== 'object') return false;
    const rec = a as Record<string, unknown>;
    if (rec['kind'] === 'pasted_text') return typeof rec['text'] === 'string';
    if (rec['kind'] === 'file') {
      return (
        typeof rec['name'] === 'string' &&
        typeof rec['mime'] === 'string' &&
        typeof rec['size'] === 'number' &&
        !('text' in rec) // never load file text from the database
      );
    }
    return false;
  });
}

export interface FittedAttachment {
  /** The text the model will actually see. */
  text: string;
  totalLines: number;
  /** Set when not all of it fits: how much is used, in lines (or characters for one long line). */
  cut?: { lines: number } | { chars: number };
}

/**
 * Share `maxChars` between attachments in order, cutting at whole lines. Each gets as much as
 * fits; once one has to be cut, the ones after it are left out entirely.
 */
export function fitAttachments(list: PastedText[], maxChars: number): FittedAttachment[] {
  let left = Math.max(0, maxChars);
  return list.map(({ text }) => {
    const totalLines = countLines(text);
    if (text.length <= left) {
      left -= text.length;
      return { text, totalLines };
    }
    const maxCharsLeft = left;
    // Longest run of whole lines that fits.
    let end = -1;
    let lines = 0;
    for (let i = text.indexOf('\n'); i !== -1 && i <= left; i = text.indexOf('\n', i + 1)) {
      end = i;
      lines++;
    }
    left = 0;
    if (lines > 0) return { text: text.slice(0, end), totalLines, cut: { lines } };
    // A single very long first line: fall back to characters.
    return { text: text.slice(0, maxCharsLeft), totalLines, cut: { chars: maxCharsLeft } };
  });
}

/** What to tell the user about attachments that won't be read in full. Empty if all fit. */
export function fitWarnings(fitted: FittedAttachment[]): string[] {
  const many = fitted.length > 1;
  return fitted.flatMap((f, i) => {
    if (!f.cut) return [];
    const which = many ? `Pasted text ${i + 1}` : 'This pasted text';
    if (!f.text)
      return [`${which} won’t be read: there’s no room left for it in the model’s context.`];
    const used =
      'lines' in f.cut
        ? `the first ${f.cut.lines.toLocaleString('en-US')} of ${f.totalLines.toLocaleString('en-US')} lines`
        : `the first ${f.cut.chars.toLocaleString('en-US')} characters`;
    return [`${which} is too long for the model to read in full; ${used} will be used.`];
  });
}

/** Neutralise anything in pasted text that looks like our delimiters. */
function escapePasted(text: string): string {
  return text.replace(/<\/?pasted_text[^>]*>/gi, '');
}

/** The attachments as the model sees them, clearly delimited and numbered. */
export function formatAttachments(fitted: FittedAttachment[]): string {
  return fitted
    .map((f, i) => {
      const n = i + 1;
      const note = !f.cut
        ? `${f.totalLines} lines`
        : !f.text
          ? 'left out: too long to fit'
          : 'lines' in f.cut
            ? `first ${f.cut.lines} of ${f.totalLines} lines; the rest was cut to fit`
            : `first ${f.cut.chars} characters; the rest was cut to fit`;
      return `Pasted text ${n} (${note}):\n<pasted_text id="${n}">\n${escapePasted(f.text)}\n</pasted_text>`;
    })
    .join('\n\n');
}
