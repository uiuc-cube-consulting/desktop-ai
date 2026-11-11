// Supabase reads/writes for chats and messages. RLS decides what comes back.
import { supabase, type Tables } from '@/lib/supabase';
import type { Json } from '@/lib/database.types';
import type { Source } from '@/lib/types';
import { parseAttachments, type Attachment } from '@/lib/pastedText';

export type Chat = Tables<'chats'>;
export type Message = Omit<Tables<'messages'>, 'sources' | 'attachments'> & {
  sources: Source[];
  attachments: Attachment[];
};

function toMessage(r: Tables<'messages'>): Message {
  return {
    ...r,
    sources: (r.sources ?? []) as unknown as Source[],
    attachments: parseAttachments(r.attachments),
  };
}

const SIDEBAR_LIMIT = 500;

function check<T>(res: { data: T; error: { message: string } | null }): NonNullable<T> {
  if (res.error) throw new Error(res.error.message);
  if (res.data == null) throw new Error('No data returned');
  return res.data;
}

function checkOk(res: { error: { message: string } | null }): void {
  if (res.error) throw new Error(res.error.message);
}

/** Every chat this user can see, newest first (own + project-mates; all for leads/execs). */
export async function listVisibleChats(): Promise<Chat[]> {
  return check(
    await supabase
      .from('chats')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(SIDEBAR_LIMIT),
  );
}

export async function createChat(
  ownerId: string,
  projectId: string | null,
  title: string,
): Promise<Chat> {
  return check(
    await supabase
      .from('chats')
      .insert({ owner_id: ownerId, project_id: projectId, title })
      .select()
      .single(),
  );
}

export async function renameChat(id: string, title: string): Promise<void> {
  checkOk(await supabase.from('chats').update({ title }).eq('id', id));
}

export async function deleteChat(id: string): Promise<void> {
  checkOk(await supabase.from('chats').delete().eq('id', id));
}

export async function listMessages(chatId: string): Promise<Message[]> {
  const rows = check(
    await supabase
      .from('messages')
      .select('*')
      .eq('chat_id', chatId)
      .order('created_at', { ascending: true }),
  );
  return rows.map(toMessage);
}

export async function addMessage(
  chatId: string,
  role: 'user' | 'assistant',
  content: string,
  extra: { sources?: Source[]; model?: string; attachments?: Attachment[] } = {},
): Promise<Message> {
  const row = check(
    await supabase
      .from('messages')
      .insert({
        chat_id: chatId,
        role,
        content,
        sources: (extra.sources ?? []) as unknown as NonNullable<Json>,
        model: extra.model ?? null,
        attachments: (extra.attachments ?? []) as unknown as NonNullable<Json>,
      })
      .select()
      .single(),
  );
  return toMessage(row);
}

export async function deleteMessage(id: string): Promise<void> {
  checkOk(await supabase.from('messages').delete().eq('id', id));
}

export async function ownerNames(ids: string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const rows = check(await supabase.from('profiles').select('id, full_name, email').in('id', ids));
  return new Map(rows.map((r) => [r.id, r.full_name || r.email]));
}

/** First question -> chat title. */
export function titleFromQuestion(q: string): string {
  const oneLine = q.replace(/\s+/g, ' ').trim();
  return oneLine.length > 60 ? `${oneLine.slice(0, 57)}…` : oneLine || 'New chat';
}
