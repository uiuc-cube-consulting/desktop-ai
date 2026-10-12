import { describe, expect, it, vi } from 'vitest';
import { GoogleAuthExpiredError } from '@/lib/auth/google';
import { DEFAULT_CONFIG } from '@/lib/config';
import { gatherContext } from './answer';

const supabase = {
  rpc: vi.fn().mockResolvedValue({ data: [], error: null }),
  from: vi.fn(),
} as never;

describe('gatherContext', () => {
  it('keeps answering when Drive auth has expired, and flags it', async () => {
    const drive = {
      drive: {} as never,
      cache: { get: async () => null, put: async () => undefined },
      complete: async () => {
        throw new GoogleAuthExpiredError();
      },
    };
    // complete() failing is swallowed by query rewriting; force the folder walk to fail instead.
    drive.drive = {
      listChildFolders: async () => Promise.reject(new GoogleAuthExpiredError()),
    } as never;
    const out = await gatherContext({
      supabase,
      embedder: { embed: async () => [[0.1]] },
      config: DEFAULT_CONFIG,
      chat: { project_id: 'p1', id: 'c1' },
      project: { id: 'p1', drive_folder_id: 'folder-x' },
      question: 'pricing?',
      drive,
    });
    expect(out.driveAuthExpired).toBe(true);
    expect(out.contexts).toEqual([]);
    expect(out.warnings[0]).toMatch(/Reconnect Google/);
  });

  it('skips Drive for cross-project chats', async () => {
    const listChildFolders = vi.fn();
    const out = await gatherContext({
      supabase,
      embedder: { embed: async () => [[0.1]] },
      config: DEFAULT_CONFIG,
      chat: { project_id: null },
      project: null,
      question: 'q',
      drive: {
        drive: { listChildFolders } as never,
        cache: { get: async () => null, put: async () => undefined },
        complete: async () => '[]',
      },
    });
    expect(listChildFolders).not.toHaveBeenCalled();
    expect(out.warnings).toEqual([]);
  });
});
