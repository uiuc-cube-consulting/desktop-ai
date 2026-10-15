import { describe, expect, it, vi } from 'vitest';
import {
  backfillChatIndex,
  backfillNoteIndex,
  CHAT_BACKFILL_LIMIT,
  chatExchanges,
  reindexNote,
} from './indexer';

/**
 * Minimal chainable fake of the supabase-js query builder. Selects honour eq/in filters on
 * columns the fake rows actually have; deletes record their filters.
 */
function fakeSupabase(tables: Record<string, Record<string, unknown>[]>) {
  const inserted: unknown[] = [];
  const deleted: Record<string, unknown>[] = [];
  const from = vi.fn((table: string) => {
    const filters: Record<string, unknown> = {};
    const builder = {
      select: () => builder,
      order: () => builder,
      eq: (col: string, val: unknown) => {
        filters[col] = val;
        return builder;
      },
      in: (col: string, vals: unknown[]) => {
        filters[col] = { in: vals };
        return builder;
      },
      neq: (col: string, val: unknown) => {
        filters[col] = { neq: val };
        return builder;
      },
      delete: () => {
        deleted.push(filters);
        return builder;
      },
      insert: (rows: unknown[]) => {
        inserted.push(...rows);
        return Promise.resolve({ error: null });
      },
      then: (resolve: (v: unknown) => void) => {
        const rows = (tables[table] ?? []).filter((r) =>
          Object.entries(filters).every(([col, f]) => {
            if (!(col in r)) return true;
            if (f && typeof f === 'object' && 'in' in f)
              return (f.in as unknown[]).includes(r[col]);
            if (f && typeof f === 'object' && 'neq' in f) return r[col] !== f.neq;
            return r[col] === f;
          }),
        );
        resolve({ data: rows, error: null });
      },
    };
    return builder;
  });
  return { client: { from } as never, inserted, deleted };
}

const embedder = { embed: async (_m: string, input: string[]) => input.map(() => [0.5, 0.5]) };

describe('indexer', () => {
  it('re-indexing a note deletes old chunks then inserts new ones with the model name', async () => {
    const sb = fakeSupabase({});
    const n = await reindexNote(
      { supabase: sb.client, embedder, embedModel: 'nomic-embed-text' },
      {
        id: 'n1',
        title: 'Scope',
        category: 'scope',
        body: 'In scope: pricing.',
      },
    );
    expect(n).toBe(1);
    expect(sb.deleted[0]).toMatchObject({ source_type: 'note', source_id: 'n1' });
    expect(sb.inserted[0]).toMatchObject({
      source_type: 'note',
      source_id: 'n1',
      embed_model: 'nomic-embed-text',
      embedding: '[0.5,0.5]',
    });
    // project_id is never sent: the database trigger fills it in.
    expect(sb.inserted[0]).not.toHaveProperty('project_id');
  });

  it('backfill only embeds notes that have no chunks for the current model', async () => {
    const sb = fakeSupabase({
      project_notes: [
        { id: 'a', title: 'A', category: 'other', body: 'x' },
        { id: 'b', title: 'B', category: 'other', body: 'y' },
      ],
      chunks: [{ source_id: 'a' }],
    });
    const n = await backfillNoteIndex({ supabase: sb.client, embedder, embedModel: 'm' }, 'p1');
    expect(n).toBe(1);
    expect(sb.inserted).toHaveLength(1);
    expect(sb.inserted[0]).toMatchObject({ source_id: 'b' });
  });

  it('concurrent backfills for the same project share one run', async () => {
    const sb = fakeSupabase({
      project_notes: [{ id: 'a', title: 'A', category: 'other', body: 'x' }],
      chunks: [],
    });
    const deps = { supabase: sb.client, embedder, embedModel: 'm' };
    const [a, b] = await Promise.all([
      backfillNoteIndex(deps, 'p1'),
      backfillNoteIndex(deps, 'p1'),
    ]);
    expect([a, b]).toEqual([1, 1]);
    expect(sb.inserted).toHaveLength(1);
  });
});

describe('chat re-embedding after an embed_model change', () => {
  const msg = (chat_id: string, role: string, content: string) => ({ chat_id, role, content });

  it('pairs questions with answers and skips stopped answers', () => {
    expect(
      chatExchanges([
        { role: 'user', content: 'Q1' },
        { role: 'assistant', content: 'A1' },
        { role: 'user', content: 'Q2' },
        { role: 'assistant', content: 'partial\n\n_(stopped)_' },
        { role: 'user', content: 'Q3' },
      ]),
    ).toEqual([['Q1', 'A1']]);
  });

  it("re-embeds only the user's chats missing current-model chunks, then drops old ones", async () => {
    const sb = fakeSupabase({
      chats: [
        { id: 'c1', title: 'Already done', owner_id: 'me' },
        { id: 'c2', title: 'Pricing', owner_id: 'me' },
        { id: 'c3', title: 'Empty', owner_id: 'me' },
        { id: 'x9', title: 'Someone else', owner_id: 'other' },
      ],
      chunks: [
        { source_id: 'c1', source_type: 'chat', embed_model: 'new-embed' },
        { source_id: 'c2', source_type: 'chat', embed_model: 'old-embed' },
      ],
      messages: [
        msg('c2', 'user', 'What price?'),
        msg('c2', 'assistant', 'Raise it 5% [1].'),
        msg('x9', 'user', 'not mine'),
        msg('x9', 'assistant', 'not mine'),
      ],
    });
    const n = await backfillChatIndex(
      { supabase: sb.client, embedder, embedModel: 'new-embed' },
      'me',
      { pauseMs: 0 },
    );
    expect(n).toBe(1);
    expect(sb.inserted).toHaveLength(1);
    expect(sb.inserted[0]).toMatchObject({
      source_type: 'chat',
      source_id: 'c2',
      embed_model: 'new-embed',
    });
    expect(sb.deleted).toEqual([
      { source_type: 'chat', source_id: 'c2', embed_model: { neq: 'new-embed' } },
    ]);
  });

  it(`does at most ${CHAT_BACKFILL_LIMIT} chats per launch`, async () => {
    const chats = Array.from({ length: CHAT_BACKFILL_LIMIT + 5 }, (_, i) => ({
      id: `c${i}`,
      title: `Chat ${i}`,
      owner_id: 'me',
    }));
    const sb = fakeSupabase({
      chats,
      chunks: [],
      messages: chats.flatMap((c) => [msg(c.id, 'user', 'Q'), msg(c.id, 'assistant', 'A')]),
    });
    const n = await backfillChatIndex({ supabase: sb.client, embedder, embedModel: 'm' }, 'me', {
      pauseMs: 0,
    });
    expect(n).toBe(CHAT_BACKFILL_LIMIT);
  });
});
