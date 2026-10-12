// Background indexing: chunk -> embed locally -> write vector + text to `chunks`.
// Failures are logged and swallowed: a missed index entry must never break chatting.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import { chunkExchange, chunkNote } from './chunking';
import { toPgVector, type Embedder } from './retrieve';

interface IndexDeps {
  supabase: SupabaseClient<Database>;
  embedder: Embedder;
  embedModel: string;
}

async function insertChunks(
  deps: IndexDeps,
  sourceType: 'chat' | 'note',
  sourceId: string,
  texts: string[],
) {
  if (texts.length === 0) return 0;
  const vectors = await deps.embedder.embed(deps.embedModel, texts);
  const rows = texts.map((content, i) => ({
    source_type: sourceType,
    source_id: sourceId,
    content,
    embedding: toPgVector(vectors[i]!),
    embed_model: deps.embedModel,
  }));
  // project_id is filled in by a database trigger from the source row.
  const { error } = await deps.supabase.from('chunks').insert(rows);
  if (error) throw new Error(error.message);
  return rows.length;
}

/** Index one Q/A exchange from a chat. Appends; old exchanges stay indexed. */
export async function indexExchange(
  deps: IndexDeps,
  chat: { id: string; title: string },
  question: string,
  answer: string,
): Promise<number> {
  return insertChunks(deps, 'chat', chat.id, chunkExchange(chat.title, question, answer));
}

/** Re-index a note after save: delete its old chunks, then insert fresh ones. */
export async function reindexNote(
  deps: IndexDeps,
  note: { id: string; title: string; category: string; body: string },
): Promise<number> {
  const { error } = await deps.supabase
    .from('chunks')
    .delete()
    .eq('source_type', 'note')
    .eq('source_id', note.id);
  if (error) throw new Error(error.message);
  return insertChunks(deps, 'note', note.id, chunkNote(note.title, note.category, note.body));
}

/** Fire-and-forget wrapper used by the UI. */
export function inBackground(label: string, work: () => Promise<unknown>): void {
  void work().catch((e: unknown) => {
    console.warn(`[index] ${label} failed:`, e);
  });
}

/**
 * Embed any notes in a project that have no chunks for the current embedding model:
 * notes added from the Supabase dashboard / seed, or every note after `embed_model` changes.
 * Runs when someone who can write notes (PM/SC/exec) opens Project info. Returns how many
 * notes were (re)indexed.
 */
const backfillsInFlight = new Map<string, Promise<number>>();

export function backfillNoteIndex(deps: IndexDeps, projectId: string): Promise<number> {
  // Two tabs/effects starting a backfill at once would both delete+insert and leave duplicates.
  const key = `${projectId}:${deps.embedModel}`;
  const running = backfillsInFlight.get(key);
  if (running) return running;
  const p = runBackfill(deps, projectId).finally(() => backfillsInFlight.delete(key));
  backfillsInFlight.set(key, p);
  return p;
}

async function runBackfill(deps: IndexDeps, projectId: string): Promise<number> {
  const [notes, chunks] = await Promise.all([
    deps.supabase
      .from('project_notes')
      .select('id, title, category, body')
      .eq('project_id', projectId),
    deps.supabase
      .from('chunks')
      .select('source_id')
      .eq('project_id', projectId)
      .eq('source_type', 'note')
      .eq('embed_model', deps.embedModel),
  ]);
  if (notes.error) throw new Error(notes.error.message);
  if (chunks.error) throw new Error(chunks.error.message);
  const indexed = new Set(chunks.data.map((c) => c.source_id));
  const missing = notes.data.filter((n) => !indexed.has(n.id));
  for (const note of missing) await reindexNote(deps, note);
  return missing.length;
}
