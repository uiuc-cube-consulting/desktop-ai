// Live Drive search for one question:
//   question -> 2–3 keyword queries (local model) -> files.list (fullText, project folder tree)
//   -> top N files -> export to text (cached on disk by id+modifiedTime) -> truncate -> contexts
// Drive text is used for this one prompt and the local cache only. It is never sent to Supabase.
import type { RetrievedContext } from '@/lib/types';
import { truncate } from '../02-rag/buildPrompt';
import { DriveClient, buildSearchQuery, extractionFor, type DriveFile } from './driveClient';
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
}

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

export function cacheKey(f: DriveFile): string {
  return `${f.id}:${f.modifiedTime}`;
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
      if (!extractionFor(file.mimeType)) {
        return {
          score: normScore,
          text: '',
          source: {
            ...base,
            snippet: 'This file type isn’t supported yet (PDF/DOCX/PPTX).',
            unsupported: true,
          },
        };
      }
      const key = cacheKey(file);
      let text = await deps.cache.get(key).catch(() => null);
      if (text == null) {
        text = (await deps.drive.extractText(file, opts.signal)) ?? '';
        await deps.cache.put(key, text).catch(() => undefined);
      }
      const clipped = truncate(text, maxChars);
      return {
        score: normScore,
        text: clipped,
        source: { ...base, snippet: clipped.slice(0, 240) },
      };
    }),
  );
}
