// Supabase reads and writes for answer feedback. Row-Level Security decides what is allowed
// (supabase/migrations/20261111000001_message_feedback.sql); this file only asks.
//
// The client is passed in (not imported) so tests can fake it and never touch a network.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/lib/database.types';
import type { Feedback } from './feedbackModel';

export type FeedbackClient = Pick<SupabaseClient<Database>, 'from'>;

/**
 * Why a save or load failed, in only the two ways the screen treats differently:
 *  - 'denied': the database said no (e.g. your access was removed). Don't offer Retry.
 *  - 'failed': anything else (offline, timeout, unexpected). Roll back and offer Retry.
 */
export class FeedbackError extends Error {
  readonly kind: 'denied' | 'failed';
  constructor(kind: 'denied' | 'failed', message: string) {
    super(message);
    this.name = 'FeedbackError';
    this.kind = kind;
  }
}

function toFeedbackError(err: unknown): FeedbackError {
  if (err instanceof FeedbackError) return err;
  const e = err as { code?: unknown; message?: unknown } | null;
  const message = typeof e?.message === 'string' ? e.message : 'Request failed';
  // 42501 = Postgres "insufficient_privilege": a row-level security policy refused the request.
  return new FeedbackError(e?.code === '42501' ? 'denied' : 'failed', message);
}

/** Await a Supabase request, turning both returned errors and thrown ones into FeedbackError. */
async function run<T>(
  request: PromiseLike<{ data: T; error: { code?: string; message: string } | null }>,
): Promise<T> {
  let res;
  try {
    res = await request;
  } catch (err) {
    throw toFeedbackError(err);
  }
  if (res.error) throw toFeedbackError(res.error);
  return res.data;
}

/**
 * MY feedback on these messages, keyed by message id.
 * The `user_id` filter is essential: RLS lets an exec read EVERYONE's ratings, so without it an
 * exec's buttons would light up from other people's votes.
 */
export async function listMyFeedback(
  client: FeedbackClient,
  userId: string,
  messageIds: string[],
): Promise<Map<string, Feedback>> {
  const found = new Map<string, Feedback>();
  if (messageIds.length === 0) return found;
  const rows = await run(
    client
      .from('message_feedback')
      .select('message_id, rating, comment')
      .eq('user_id', userId)
      .in('message_id', messageIds),
  );
  for (const row of rows ?? []) {
    if (row.rating === 1 || row.rating === -1) {
      found.set(row.message_id, { rating: row.rating, comment: row.comment });
    }
  }
  return found;
}

/** Rate, or change a rating or comment. One row per (message, person): this updates it in place. */
export async function setFeedback(
  client: FeedbackClient,
  userId: string,
  messageId: string,
  feedback: Feedback,
): Promise<void> {
  await run(
    client.from('message_feedback').upsert(
      {
        message_id: messageId,
        user_id: userId,
        rating: feedback.rating,
        comment: feedback.comment,
      },
      { onConflict: 'message_id,user_id' },
    ),
  );
}

/** Remove my rating (a real delete). Removing something already gone is not an error. */
export async function clearFeedback(
  client: FeedbackClient,
  userId: string,
  messageId: string,
): Promise<void> {
  await run(
    client.from('message_feedback').delete().eq('message_id', messageId).eq('user_id', userId),
  );
}
