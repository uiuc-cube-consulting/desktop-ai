import { describe, expect, it, vi } from 'vitest';
import { retrieveChunks, toPgVector } from './retrieve';

function fakeSupabase(rows: unknown[]) {
  const rpc = vi.fn().mockResolvedValue({ data: rows, error: null });
  const from = vi.fn((table: string) => ({
    select: () => ({
      in: (_col: string, ids: string[]) =>
        Promise.resolve({ data: ids.map((id) => ({ id, title: `${table}:${id}` })) }),
    }),
  }));
  return { rpc, from } as unknown as Parameters<typeof retrieveChunks>[0]['supabase'] & {
    rpc: typeof rpc;
  };
}

describe('retrieveChunks', () => {
  it('passes scope + model to match_chunks and merges chunks per source', async () => {
    const sb = fakeSupabase([
      {
        id: '1',
        source_type: 'note',
        source_id: 'n1',
        project_id: 'p',
        content: 'a',
        similarity: 0.8,
      },
      {
        id: '2',
        source_type: 'note',
        source_id: 'n1',
        project_id: 'p',
        content: 'b',
        similarity: 0.7,
      },
      {
        id: '3',
        source_type: 'chat',
        source_id: 'c1',
        project_id: 'p',
        content: 'c',
        similarity: 0.6,
      },
      {
        id: '4',
        source_type: 'chat',
        source_id: 'current',
        project_id: 'p',
        content: 'x',
        similarity: 0.99,
      },
      {
        id: '5',
        source_type: 'chat',
        source_id: 'c2',
        project_id: 'p',
        content: 'weak',
        similarity: 0.1,
      },
    ]);
    const embedder = { embed: vi.fn().mockResolvedValue([[0.1, 0.2]]) };
    const out = await retrieveChunks({
      supabase: sb,
      embedder,
      embedModel: 'nomic-embed-text',
      question: 'q',
      scope: { projectIds: ['p'], driveFolderIds: [] },
      matchCount: 8,
      excludeChatId: 'current',
    });
    expect(sb.rpc).toHaveBeenCalledWith('match_chunks', {
      query_embedding: '[0.1,0.2]',
      project_ids: ['p'],
      match_count: 8,
      filter_embed_model: 'nomic-embed-text',
    });
    expect(out).toHaveLength(2);
    const noteCtx = out.find((c) => c.source.kind === 'note')!;
    expect(noteCtx.text).toBe('a\n…\nb');
    expect(noteCtx.score).toBe(0.8);
    expect(noteCtx.source.kind === 'note' && noteCtx.source.title).toBe('project_notes:n1');
  });

  it('sends project_ids undefined (all readable) for cross-project scope', async () => {
    const sb = fakeSupabase([]);
    await retrieveChunks({
      supabase: sb,
      embedder: { embed: async () => [[1]] },
      embedModel: 'm',
      question: 'q',
      scope: { projectIds: null, driveFolderIds: [] },
      matchCount: 3,
    });
    expect(sb.rpc.mock.calls[0]![1].project_ids).toBeUndefined();
  });

  it('formats vectors for pgvector', () => {
    expect(toPgVector([1, -0.5])).toBe('[1,-0.5]');
  });
});
