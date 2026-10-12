import { describe, expect, it, beforeEach } from 'vitest';
import { fakeFetch, jsonResponse } from '@/test/fakes';
import { DriveClient, buildSearchQuery, escapeQ, GOOGLE_DOC } from './driveClient';
import { clearFolderTreeCache, searchDrive } from './driveSearch';

const files = {
  doc: {
    id: 'd1',
    name: 'Interview notes',
    mimeType: GOOGLE_DOC,
    modifiedTime: '2026-10-01T00:00:00Z',
    webViewLink: 'https://docs.google.com/d1',
  },
  pdf: {
    id: 'p1',
    name: 'Deck.pdf',
    mimeType: 'application/pdf',
    modifiedTime: '2026-10-01T00:00:00Z',
  },
};

function setup(cache = new Map<string, string>()) {
  const fetchFn = fakeFetch({
    '/export': () => new Response('Client said pricing is too high.'),
    '/files?': (url) => {
      const q = new URL(url).searchParams.get('q')!;
      if (q.includes("mimeType = 'application/vnd.google-apps.folder'")) {
        return jsonResponse({ files: q.includes("'root'") ? [{ id: 'sub' }] : [] });
      }
      return jsonResponse({ files: [files.doc, files.pdf] });
    },
  });
  const drive = new DriveClient(async () => 'tok', fetchFn);
  const deps = {
    drive,
    cache: {
      get: async (k: string) => cache.get(k) ?? null,
      put: async (k: string, v: string) => void cache.set(k, v),
    },
    complete: async () => '["pricing", "interviews"]',
  };
  return { deps, fetchFn, cache };
}

describe('Drive query building', () => {
  it('escapes quotes and backslashes', () => {
    expect(escapeQ("O'Brien\\x")).toBe("O\\'Brien\\\\x");
  });
  it('restricts to the folder tree and excludes folders/trash', () => {
    const q = buildSearchQuery("client's pricing", ['a', 'b']);
    expect(q).toContain("fullText contains 'client\\'s pricing'");
    expect(q).toContain("('a' in parents or 'b' in parents)");
    expect(q).toContain('trashed = false');
  });
});

describe('searchDrive', () => {
  beforeEach(() => clearFolderTreeCache());

  it('searches the folder + subfolders, extracts Google Docs, flags PDFs', async () => {
    const { deps, fetchFn, cache } = setup();
    const out = await searchDrive(deps, { question: 'pricing?', folderIds: ['root'], maxFiles: 3 });
    expect(out).toHaveLength(2);
    const doc = out.find((c) => c.source.kind === 'drive' && c.source.fileId === 'd1')!;
    expect(doc.text).toBe('Client said pricing is too high.');
    const pdf = out.find((c) => c.source.kind === 'drive' && c.source.fileId === 'p1')!;
    expect(pdf.source.kind === 'drive' && pdf.source.unsupported).toBe(true);
    // Searched both root and its subfolder.
    const searchCall = fetchFn.calls.find((c) => c.url.includes('fullText'))!;
    expect(new URL(searchCall.url).searchParams.get('q')).toMatch(
      /'root' in parents or 'sub' in parents/,
    );
    // Every request carries the user's own token.
    expect(
      fetchFn.calls.every(
        (c) => (c.init?.headers as Record<string, string>).authorization === 'Bearer tok',
      ),
    ).toBe(true);
    expect(cache.get('d1:2026-10-01T00:00:00Z')).toBe('Client said pricing is too high.');
  });

  it('uses the disk cache instead of re-exporting', async () => {
    const { deps, fetchFn } = setup(new Map([['d1:2026-10-01T00:00:00Z', 'cached text']]));
    const out = await searchDrive(deps, { question: 'pricing?', folderIds: ['root'], maxFiles: 1 });
    expect(out[0]!.text).toBe('cached text');
    expect(fetchFn.calls.some((c) => c.url.includes('/export'))).toBe(false);
  });

  it('does nothing without a Drive folder', async () => {
    const { deps, fetchFn } = setup();
    expect(await searchDrive(deps, { question: 'x', folderIds: [], maxFiles: 3 })).toEqual([]);
    expect(fetchFn.calls).toHaveLength(0);
  });
});
