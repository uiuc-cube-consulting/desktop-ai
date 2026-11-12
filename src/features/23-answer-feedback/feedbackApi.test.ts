import { describe, expect, it } from 'vitest';
import {
  FeedbackError,
  clearFeedback,
  listMyFeedback,
  setFeedback,
  type FeedbackClient,
} from './feedbackApi';

const ME = 'a0000000-0000-0000-0000-000000000013';
const MSG = 'f0000000-0000-0000-0000-000000000001';
const MSG2 = 'f0000000-0000-0000-0000-000000000002';

type Result = { data?: unknown; error?: { code?: string; message: string } | null };

/**
 * A stand-in for the Supabase client, so no test touches a network or a database.
 * Every method call (`.from()`, `.select()`, `.eq()` ...) is recorded in `calls`, and awaiting the
 * chain gives `result`. Pass an Error instead to simulate the request itself failing (offline).
 */
function fakeClient(result: Result | Error) {
  const calls: [string, unknown[]][] = [];
  const chain: unknown = new Proxy(
    {},
    {
      get(_target, prop) {
        if (prop === 'then') {
          return (resolve: (v: unknown) => unknown, reject: (e: unknown) => unknown) =>
            (result instanceof Error ? Promise.reject(result) : Promise.resolve(result)).then(
              resolve,
              reject,
            );
        }
        return (...args: unknown[]) => {
          calls.push([String(prop), args]);
          return chain;
        };
      },
    },
  );
  const client = { from: (...args: unknown[]) => (calls.push(['from', args]), chain) };
  return { client: client as unknown as FeedbackClient, calls };
}

describe('listMyFeedback', () => {
  it('asks only for my own rows, for the given messages', async () => {
    const { client, calls } = fakeClient({ data: [], error: null });
    await listMyFeedback(client, ME, [MSG]);
    expect(calls).toContainEqual(['from', ['message_feedback']]);
    // An exec can READ everyone's ratings, so without this filter their buttons would light up
    // from other people's votes.
    expect(calls).toContainEqual(['eq', ['user_id', ME]]);
    expect(calls).toContainEqual(['in', ['message_id', [MSG]]]);
  });

  it('returns a map from message id to my rating and comment', async () => {
    const { client } = fakeClient({
      data: [
        { message_id: MSG, rating: -1, comment: 'wrong tier names' },
        { message_id: MSG2, rating: 1, comment: null },
      ],
      error: null,
    });
    const found = await listMyFeedback(client, ME, [MSG, MSG2]);
    expect(found.get(MSG)).toEqual({ rating: -1, comment: 'wrong tier names' });
    expect(found.get(MSG2)).toEqual({ rating: 1, comment: null });
  });

  it('skips rows with a rating outside -1/1 instead of trusting them', async () => {
    const { client } = fakeClient({
      data: [{ message_id: MSG, rating: 7, comment: null }],
      error: null,
    });
    expect((await listMyFeedback(client, ME, [MSG])).size).toBe(0);
  });

  it('does not call the database when there are no messages', async () => {
    const { client, calls } = fakeClient({ data: [], error: null });
    expect((await listMyFeedback(client, ME, [])).size).toBe(0);
    expect(calls).toHaveLength(0);
  });
});

describe('setFeedback (rate, or change a rating or comment)', () => {
  it('upserts on (message_id, user_id), so changing your mind updates the same row', async () => {
    const { client, calls } = fakeClient({ error: null });
    await setFeedback(client, ME, MSG, { rating: -1, comment: 'wrong tier names' });
    expect(calls).toContainEqual(['from', ['message_feedback']]);
    expect(calls).toContainEqual([
      'upsert',
      [
        { message_id: MSG, user_id: ME, rating: -1, comment: 'wrong tier names' },
        { onConflict: 'message_id,user_id' },
      ],
    ]);
  });

  it('sends a null comment when there is none', async () => {
    const { client, calls } = fakeClient({ error: null });
    await setFeedback(client, ME, MSG, { rating: 1, comment: null });
    const upsert = calls.find(([name]) => name === 'upsert');
    expect(upsert?.[1][0]).toMatchObject({ rating: 1, comment: null });
  });
});

describe('clearFeedback (remove a rating)', () => {
  it('deletes only my row for that message', async () => {
    const { client, calls } = fakeClient({ error: null });
    await clearFeedback(client, ME, MSG);
    expect(calls).toContainEqual(['from', ['message_feedback']]);
    expect(calls.map(([name]) => name)).toContain('delete');
    expect(calls).toContainEqual(['eq', ['message_id', MSG]]);
    expect(calls).toContainEqual(['eq', ['user_id', ME]]);
  });

  it('is not an error when there was nothing to delete (already removed)', async () => {
    const { client } = fakeClient({ error: null });
    await expect(clearFeedback(client, ME, MSG)).resolves.toBeUndefined();
  });
});

describe('errors', () => {
  it('maps a Postgres "permission denied" (42501) to kind "denied"', async () => {
    const { client } = fakeClient({
      error: { code: '42501', message: 'new row violates row-level security policy' },
    });
    const err = await setFeedback(client, ME, MSG, { rating: 1, comment: null }).catch((e) => e);
    expect(err).toBeInstanceOf(FeedbackError);
    expect(err.kind).toBe('denied');
  });

  it('maps any other database error to kind "failed"', async () => {
    const { client } = fakeClient({ error: { code: '23514', message: 'check violation' } });
    await expect(listMyFeedback(client, ME, [MSG])).rejects.toMatchObject({ kind: 'failed' });
    await expect(clearFeedback(client, ME, MSG)).rejects.toMatchObject({ kind: 'failed' });
  });

  it('maps an error with no code (e.g. the server was unreachable) to kind "failed"', async () => {
    const { client } = fakeClient({ error: { message: 'Failed to fetch' } });
    await expect(setFeedback(client, ME, MSG, { rating: 1, comment: null })).rejects.toMatchObject({
      kind: 'failed',
    });
  });

  it('maps a request that throws (offline) to kind "failed"', async () => {
    const { client } = fakeClient(new TypeError('Failed to fetch'));
    const err = await clearFeedback(client, ME, MSG).catch((e) => e);
    expect(err).toBeInstanceOf(FeedbackError);
    expect(err.kind).toBe('failed');
  });
});
