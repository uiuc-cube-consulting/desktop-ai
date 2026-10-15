// Live Drive search for one question:
//   question -> 2–3 keyword queries (local model) -> files.list (fullText, project folder tree)
//   -> top N files -> export to text (cached on disk by id+modifiedTime) -> truncate -> contexts
// Drive text is used for this one prompt and the local cache only. It is never sent to Supabase.
import type { RetrievedContext } from '@/lib/types';
import { truncate } from '../02-rag/buildPrompt';
import {
  DriveClient,
  GOOGLE_SHEET,
  buildSearchQuery,
  extractionFor,
  type DriveFile,
} from './driveClient';
import type { Embedder } from '../02-rag/retrieve';
import { relevantExcerpt } from './excerpt';
import { parseQueries, rewriteMessages } from './queryRewrite';

export interface TextCache {
  get(key: string): Promise<string | null>;
  put(key: string, value: string): Promise<void>;
}

export interface DriveSearchDeps {
  drive: DriveClient;
  cache: TextCache;
  /** Calls the local model; used for query rewriting. */
  complete: (messages: ReturnType<typeof rewriteMessages>) => Promise<string>;
  /**
   * Local embeddings, to send the most relevant passages of long files instead of their
   * first few thousand characters. Without it, long files are simply truncated.
   */
  embedder?: Embedder;
  embedModel?: string;
}

/** PDFs/Office files above this are shown as a card but not downloaded. */
export const MAX_DOCUMENT_BYTES = 20 * 1024 * 1024;

export const MAX_FOLDERS = 60; // cap the subfolder walk so huge trees don't stall a question
const PARENTS_PER_QUERY = 20; // keep `q` well under Drive's length limit

/** Folder + all subfolders (breadth-first, capped). Cached per session per root folder. */
const treeCache = new Map<string, Promise<string[]>>();
export async function folderTree(drive: DriveClient, rootId: string, signal?: AbortSignal) {
  const cached = treeCache.get(rootId);
  if (cached) return cached;
  const p = (async () => {
    const all = [rootId];
    for (let i = 0; i < all.length && all.length < MAX_FOLDERS; i++) {
      const kids = await drive.listChildFolders(all[i]!, signal);
      for (const k of kids) if (!all.includes(k) && all.length < MAX_FOLDERS) all.push(k);
    }
    return all;
  })();
  treeCache.set(rootId, p);
  p.catch(() => treeCache.delete(rootId));
  return p;
}
export function clearFolderTreeCache() {
  treeCache.clear();
}

async function excerptOrTruncate(
  deps: DriveSearchDeps,
  text: string,
  question: string,
  maxChars: number,
  key: string,
): Promise<string> {
  if (text.length <= maxChars || !deps.embedder || !deps.embedModel)
    return truncate(text, maxChars);
  try {
    return await relevantExcerpt(
      { embedder: deps.embedder, embedModel: deps.embedModel, cache: deps.cache },
      { text, question, maxChars, cacheKey: key },
    );
  } catch {
    return truncate(text, maxChars); // embedding failed: fall back to the start of the file
  }
}

/** Card text for Drive files the assistant couldn't read. */
export const UNREADABLE = {
  type: 'Can’t read this file type. Open it in Drive instead.',
  tooLarge: 'Too large to read here (over 20 MB). Open it in Drive instead.',
  noText: 'No text found in this file (it may be a scan). Open it in Drive instead.',
  broken: 'Couldn’t read this file. Open it in Drive instead.',
};

export function cacheKey(f: DriveFile): string {
  // Sheets used to be cached as first-tab CSV; ":all-tabs" makes old entries miss.
  return `${f.id}:${f.modifiedTime}${f.mimeType === GOOGLE_SHEET ? ':all-tabs' : ''}`;
}

export function driveUrl(f: DriveFile): string {
  return f.webViewLink ?? `https://drive.google.com/file/d/${f.id}/view`;
}

export async function searchDrive(
  deps: DriveSearchDeps,
  opts: {
    question: string;
    folderIds: string[];
    maxFiles: number;
    maxCharsPerFile?: number;
    signal?: AbortSignal;
  },
): Promise<RetrievedContext[]> {
  if (opts.folderIds.length === 0 || opts.maxFiles <= 0) return [];
  const maxChars = opts.maxCharsPerFile ?? 4000;

  const queries = parseQueries(
    await deps.complete(rewriteMessages(opts.question)).catch(() => ''),
    opts.question,
  );
  if (queries.length === 0) return [];

  const folders = (
    await Promise.all(opts.folderIds.map((id) => folderTree(deps.drive, id, opts.signal)))
  ).flat();
  const folderBatches: string[][] = [];
  for (let i = 0; i < folders.length; i += PARENTS_PER_QUERY) {
    folderBatches.push(folders.slice(i, i + PARENTS_PER_QUERY));
  }

  // Rank: a file found by more queries (and earlier in Drive's ranking) wins.
  const scores = new Map<string, { file: DriveFile; score: number }>();
  const searches = queries.flatMap((q) =>
    folderBatches.map((batch) => deps.drive.search(buildSearchQuery(q, batch), 5, opts.signal)),
  );
  for (const files of await Promise.all(searches)) {
    files.forEach((file, rank) => {
      const s = scores.get(file.id) ?? { file, score: 0 };
      s.score += 1 / (rank + 1);
      scores.set(file.id, s);
    });
  }
  const top = [...scores.values()].sort((a, b) => b.score - a.score).slice(0, opts.maxFiles);
  const maxScore = top[0]?.score ?? 1;

  return Promise.all(
    top.map(async ({ file, score }): Promise<RetrievedContext> => {
      const base = {
        kind: 'drive' as const,
        fileId: file.id,
        title: file.name,
        url: driveUrl(file),
        mimeType: file.mimeType,
      };
      // Normalised to 0..1 so it sorts alongside vector similarities.
      const normScore = 0.5 + 0.5 * (score / maxScore);
      // Shown as a card the user can open in Drive, but no text goes to the model.
      const cardOnly = (snippet: string): RetrievedContext => ({
        score: normScore,
        text: '',
        source: { ...base, snippet, unsupported: true },
      });
      const how = extractionFor(file.mimeType);
      if (!how) return cardOnly(UNREADABLE.type);
      if (how.kind === 'document' && Number(file.size ?? 0) > MAX_DOCUMENT_BYTES) {
        return cardOnly(UNREADABLE.tooLarge);
      }
      const key = cacheKey(file);
      let text = await deps.cache.get(key).catch(() => null);
      if (text == null) {
        try {
          text = await deps.drive.extractText(file, opts.signal);
        } catch (e) {
          const parsed = how.kind === 'document' || file.mimeType === GOOGLE_SHEET;
          if (!parsed || opts.signal?.aborted) throw e;
          return cardOnly(UNREADABLE.broken); // one odd file shouldn't fail the whole answer
        }
        if (text == null) return cardOnly(UNREADABLE.type);
        await deps.cache.put(key, text).catch(() => undefined);
      }
      if (how.kind === 'document' && !text.trim()) return cardOnly(UNREADABLE.noText);
      const clipped = await excerptOrTruncate(deps, text, opts.question, maxChars, key);
      return {
        score: normScore,
        text: clipped,
        source: { ...base, snippet: clipped.slice(0, 240) },
      };
    }),
  );
}
