// Vector retrieval from Supabase (chats + notes). Embedding happens locally via Ollama;
// only the query vector is sent to Supabase, never the question text.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import type { RetrievedContext } from '@/lib/types';
import type { RetrievalScope } from './retrievalScope';

export interface Embedder {
  embed(model: string, input: string[]): Promise<number[][]>;
}

/** pgvector accepts the "[0.1,0.2,…]" text form. */
export function toPgVector(v: number[]): string {
  return `[${v.join(',')}]`;
}

export async function retrieveChunks(opts: {
  supabase: SupabaseClient<Database>;
  embedder: Embedder;
  embedModel: string;
  question: string;
  scope: RetrievalScope;
  matchCount: number;
  /** Don't retrieve the chat we're currently in (it's already in the history). */
  excludeChatId?: string;
  minSimilarity?: number;
}): Promise<RetrievedContext[]> {
  const [vector] = await opts.embedder.embed(opts.embedModel, [opts.question]);
  if (!vector) return [];
  const { data, error } = await opts.supabase.rpc('match_chunks', {
    query_embedding: toPgVector(vector),
    project_ids: opts.scope.projectIds ?? undefined,
    match_count: opts.matchCount,
    filter_embed_model: opts.embedModel,
  });
  if (error) throw new Error(`Retrieval failed: ${error.message}`);

  const rows = (data ?? []).filter(
    (r) =>
      r.similarity >= (opts.minSimilarity ?? 0.35) &&
      !(r.source_type === 'chat' && r.source_id === opts.excludeChatId),
  );
  if (rows.length === 0) return [];

  // Look up titles for source cards (RLS applies here too).
  const chatIds = [
    ...new Set(rows.filter((r) => r.source_type === 'chat').map((r) => r.source_id)),
  ];
  const noteIds = [
    ...new Set(rows.filter((r) => r.source_type === 'note').map((r) => r.source_id)),
  ];
  const [chats, notes] = await Promise.all([
    chatIds.length
      ? opts.supabase.from('chats').select('id, title').in('id', chatIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
    noteIds.length
      ? opts.supabase.from('project_notes').select('id, title').in('id', noteIds)
      : Promise.resolve({ data: [] as { id: string; title: string }[] }),
  ]);
  const titles = new Map<string, string>();
  for (const c of chats.data ?? []) titles.set(c.id, c.title);
  for (const n of notes.data ?? []) titles.set(n.id, n.title);

  // Merge chunks from the same source into one context so citations are per-document.
  const bySource = new Map<string, RetrievedContext>();
  for (const r of rows) {
    const key = `${r.source_type}:${r.source_id}`;
    const existing = bySource.get(key);
    if (existing) {
      existing.text += `\n…\n${r.content}`;
      existing.score = Math.max(existing.score, r.similarity);
      continue;
    }
    const title = titles.get(r.source_id) ?? (r.source_type === 'chat' ? 'Chat' : 'Note');
    const snippet = r.content.slice(0, 240);
    bySource.set(key, {
      score: r.similarity,
      text: r.content,
      source:
        r.source_type === 'chat'
          ? { kind: 'chat', chatId: r.source_id, projectId: r.project_id, title, snippet }
          : { kind: 'note', noteId: r.source_id, projectId: r.project_id!, title, snippet },
    });
  }
  return [...bySource.values()];
}
