import { describe, expect, it, vi } from 'vitest';
import { backfillNoteIndex, reindexNote } from './indexer';

/** Minimal chainable fake of the supabase-js query builder. */
function fakeSupabase(tables: Record<string, unknown[]>) {
  const inserted: unknown[] = [];
  const deleted: Record<string, unknown>[] = [];
  const from = vi.fn((table: string) => {
    const filters: Record<string, unknown> = {};
    const builder = {
      select: () => builder,
      eq: (col: string, val: unknown) => {
        filters[col] = val;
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
      then: (resolve: (v: unknown) => void) => resolve({ data: tables[table] ?? [], error: null }),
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
