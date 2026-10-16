// For long Drive files: send the model the passages most relevant to the question, not just
// the first few thousand characters. Everything happens on the laptop: chunks are embedded
// by the local model, and their vectors are cached on disk next to the extracted text.
import { chunkText } from '../02-rag/chunking';
import type { Embedder } from '../02-rag/retrieve';

/** Passage size: ~1,000 characters, smaller for small budgets so at least 3 passages fit. */
export function excerptChunkSize(maxChars: number): number {
  return Math.max(200, Math.min(1000, Math.floor(maxChars / 3)));
}
/** Embed at most this many chunks per file (~300k characters); later text is ignored. */
export const MAX_CHUNKS_EMBEDDED = 300;
/** Marks a gap between non-adjacent passages. */
export const GAP = '\n[…]\n';

export interface VectorCache {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export function cosine(a: number[], b: number[]): number {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i]! * b[i]!;
    na += a[i]! * a[i]!;
    nb += b[i]! * b[i]!;
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Take the best-scoring chunks that fit in `maxChars`, then put them back in document order
 * so the excerpt reads naturally. Non-adjacent chunks are separated by a "[…]" marker.
 */
export function pickChunks(chunks: string[], scores: number[], maxChars: number): string {
  const order = chunks.map((_, i) => i).sort((a, b) => scores[b]! - scores[a]!);
  const chosen: number[] = [];
  let used = 0;
  for (const i of order) {
    const cost = chunks[i]!.length + GAP.length;
    if (used + cost > maxChars) continue;
    chosen.push(i);
    used += cost;
  }
  chosen.sort((a, b) => a - b);
  return chosen
    .map((i, k) => (k > 0 && chosen[k - 1] !== i - 1 ? GAP : k > 0 ? '\n' : '') + chunks[i])
    .join('');
}

/** Vectors are stored as JSON with 4 significant digits: plenty for ranking, ~4x smaller. */
function encode(vectors: number[][]): string {
  return JSON.stringify(vectors.map((v) => v.map((x) => Number(x.toPrecision(4)))));
}
function decode(raw: string | null): number[][] | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as unknown;
    return Array.isArray(v) ? (v as number[][]) : null;
  } catch {
    return null;
  }
}

/**
 * The parts of `text` most relevant to `question`, at most `maxChars` long. Short texts are
 * returned whole. `cacheKey` (fileId:modifiedTime) lets repeat questions skip re-embedding.
 */
export async function relevantExcerpt(
  deps: { embedder: Embedder; embedModel: string; cache?: VectorCache },
  opts: { text: string; question: string; maxChars: number; cacheKey?: string },
): Promise<string> {
  if (opts.text.length <= opts.maxChars) return opts.text;
  const size = excerptChunkSize(opts.maxChars);
  const chunks = chunkText(opts.text, {
    maxChars: size,
    overlapChars: Math.floor(size / 7),
  }).slice(0, MAX_CHUNKS_EMBEDDED);
  if (chunks.length <= 1) return opts.text.slice(0, opts.maxChars);

  const key = opts.cacheKey && `${opts.cacheKey}:vectors:${deps.embedModel}:${size}`;
  let vectors = key && deps.cache ? decode(await deps.cache.get(key).catch(() => null)) : null;
  if (!vectors || vectors.length !== chunks.length) {
    vectors = await deps.embedder.embed(deps.embedModel, chunks);
    if (key && deps.cache) await deps.cache.put(key, encode(vectors)).catch(() => undefined);
  }
  const [q] = await deps.embedder.embed(deps.embedModel, [opts.question]);
  const scores = vectors.map((v) => cosine(q!, v));
  return pickChunks(chunks, scores, opts.maxChars);
}
