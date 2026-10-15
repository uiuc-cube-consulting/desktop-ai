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

/** Chats re-embedded per launch; the rest are picked up next time. */
export const CHAT_BACKFILL_LIMIT = 40;
/** Pause between chats so a backfill doesn't hog Ollama while someone is chatting. */
const CHAT_BACKFILL_PAUSE_MS = 250;

type MessageRow = { role: string; content: string };

/**
 * Question/answer pairs from a chat's messages, the same way `indexExchange` saw them:
 * a user message followed by an assistant answer. Stopped answers were never indexed.
 */
export function chatExchanges(messages: MessageRow[]): [string, string][] {
  const pairs: [string, string][] = [];
  for (let i = 0; i < messages.length - 1; i++) {
    const q = messages[i]!;
    const a = messages[i + 1]!;
    if (q.role === 'user' && a.role === 'assistant' && !a.content.trim().endsWith('_(stopped)_')) {
      pairs.push([q.content, a.content]);
    }
  }
  return pairs;
}

const chatBackfillsInFlight = new Map<string, Promise<number>>();

/**
 * After an `embed_model` change, old chats stop showing up in answers because retrieval only
 * uses chunks from the current model. This re-embeds the signed-in user's OWN chats (only
 * owners may write chat chunks) that have no chunks for the current model, then deletes their
 * old-model chunks. Runs in the background after launch. Each chat's chunks are written in one
 * insert, so an interrupted run never leaves a half-indexed chat. Returns how many chats were
 * re-embedded.
 */
export function backfillChatIndex(
  deps: IndexDeps,
  userId: string,
  opts: { pauseMs?: number } = {},
): Promise<number> {
  const key = `${userId}:${deps.embedModel}`;
  const running = chatBackfillsInFlight.get(key);
  if (running) return running;
  const p = runChatBackfill(deps, userId, opts.pauseMs ?? CHAT_BACKFILL_PAUSE_MS).finally(() =>
    chatBackfillsInFlight.delete(key),
  );
  chatBackfillsInFlight.set(key, p);
  return p;
}

async function runChatBackfill(deps: IndexDeps, userId: string, pauseMs: number) {
  const chats = await deps.supabase.from('chats').select('id, title').eq('owner_id', userId);
  if (chats.error) throw new Error(chats.error.message);
  if (chats.data.length === 0) return 0;

  const indexed = new Set<string>();
  const ids = chats.data.map((c) => c.id);
  for (let i = 0; i < ids.length; i += 100) {
    const res = await deps.supabase
      .from('chunks')
      .select('source_id')
      .eq('source_type', 'chat')
      .eq('embed_model', deps.embedModel)
      .in('source_id', ids.slice(i, i + 100));
    if (res.error) throw new Error(res.error.message);
    for (const c of res.data) indexed.add(c.source_id);
  }

  let done = 0;
  for (const chat of chats.data.filter((c) => !indexed.has(c.id)).slice(0, CHAT_BACKFILL_LIMIT)) {
    const msgs = await deps.supabase
      .from('messages')
      .select('role, content')
      .eq('chat_id', chat.id)
      .order('created_at', { ascending: true });
    if (msgs.error) throw new Error(msgs.error.message);
    const texts = chatExchanges(msgs.data).flatMap(([q, a]) => chunkExchange(chat.title, q, a));
    if (texts.length === 0) continue;
    await insertChunks(deps, 'chat', chat.id, texts);
    const old = await deps.supabase
      .from('chunks')
      .delete()
      .eq('source_type', 'chat')
      .eq('source_id', chat.id)
      .neq('embed_model', deps.embedModel);
    if (old.error) throw new Error(old.error.message);
    done++;
    if (pauseMs > 0) await new Promise((r) => setTimeout(r, pauseMs));
  }
  return done;
}
