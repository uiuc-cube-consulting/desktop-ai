// Split text into overlapping chunks for embedding.
// nomic-embed-text handles ~2k tokens; ~1,500 characters (~375 tokens) keeps chunks focused.

export interface ChunkOptions {
  maxChars?: number;
  overlapChars?: number;
}

const DEFAULTS = { maxChars: 1500, overlapChars: 200 };

/**
 * Greedy packer: keeps paragraphs together when possible, falls back to sentences, then
 * to hard character splits for very long runs. Consecutive chunks share `overlapChars` of
 * context so an idea split across a boundary is still findable.
 */
export function chunkText(text: string, opts: ChunkOptions = {}): string[] {
  const { maxChars, overlapChars } = { ...DEFAULTS, ...opts };
  if (overlapChars >= maxChars) throw new Error('overlapChars must be smaller than maxChars');
  const clean = text
    .replace(/\r\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  // Break into pieces no longer than maxChars.
  const pieces: string[] = [];
  for (const para of clean.split(/\n\n/)) {
    if (para.length <= maxChars) {
      pieces.push(para);
      continue;
    }
    for (const sentence of para.split(/(?<=[.!?])\s+/)) {
      if (sentence.length <= maxChars) pieces.push(sentence);
      else
        for (let i = 0; i < sentence.length; i += maxChars)
          pieces.push(sentence.slice(i, i + maxChars));
    }
  }

  const chunks: string[] = [];
  let current = '';
  for (const piece of pieces) {
    const joined = current ? `${current}\n\n${piece}` : piece;
    if (joined.length <= maxChars) {
      current = joined;
      continue;
    }
    chunks.push(current);
    const tail = overlapChars > 0 ? current.slice(-overlapChars) : '';
    const withOverlap = tail ? `${tail}\n\n${piece}` : piece;
    current = withOverlap.length <= maxChars ? withOverlap : piece;
  }
  if (current) chunks.push(current);
  return chunks;
}

/** One user question + assistant answer, formatted for indexing. */
export function chunkExchange(
  chatTitle: string,
  question: string,
  answer: string,
  opts?: ChunkOptions,
): string[] {
  // Strip citation markers like [1] — they mean nothing outside the original message.
  const cleanAnswer = answer.replace(/\[\d+\]/g, '').trim();
  return chunkText(`Chat: ${chatTitle}\nQ: ${question.trim()}\nA: ${cleanAnswer}`, opts);
}

export function chunkNote(title: string, category: string, body: string, opts?: ChunkOptions) {
  return chunkText(`Project note (${category}): ${title}\n\n${body}`, opts);
}
