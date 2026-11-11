import { describe, expect, it, beforeEach } from 'vitest';
import { fakeFetch, jsonResponse } from '@/test/fakes';
import {
  DriveClient,
  buildSearchQuery,
  escapeQ,
  GOOGLE_DOC,
  type DocumentExtractor,
} from './driveClient';
import { clearFolderTreeCache, MAX_DOCUMENT_BYTES, searchDrive, UNREADABLE } from './driveSearch';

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

describe('searchDrive with PDF / Word / PowerPoint extraction', () => {
  beforeEach(() => clearFolderTreeCache());

  function setupDocs(pdf: Record<string, unknown>, extractor: DocumentExtractor) {
    const fetchFn = fakeFetch({
      'alt=media': () => new Response(new Uint8Array([37, 80, 68, 70])),
      '/files?': (url) => {
        const q = new URL(url).searchParams.get('q')!;
        if (q.includes("mimeType = 'application/vnd.google-apps.folder'"))
          return jsonResponse({ files: [] });
        return jsonResponse({ files: [{ ...files.pdf, ...pdf }] });
      },
    });
    const cache = new Map<string, string>();
    const deps = {
      drive: new DriveClient(async () => 'tok', fetchFn, extractor),
      cache: {
        get: async (k: string) => cache.get(k) ?? null,
        put: async (k: string, v: string) => void cache.set(k, v),
      },
      complete: async () => '["pricing"]',
    };
    const run = () => searchDrive(deps, { question: 'pricing?', folderIds: ['root'], maxFiles: 3 });
    return { run, fetchFn, cache };
  }

  it('downloads the PDF with the user token and extracts it on the laptop', async () => {
    const seen: { bytes: number[]; format: string }[] = [];
    const { run, fetchFn, cache } = setupDocs({ size: '2048' }, async (bytes, format) => {
      seen.push({ bytes: [...bytes], format });
      return 'Deck says: raise prices 5%.';
    });
    const [pdf] = await run();
    expect(seen).toEqual([{ bytes: [37, 80, 68, 70], format: 'pdf' }]);
    expect(pdf!.text).toBe('Deck says: raise prices 5%.');
    expect(pdf!.source.kind === 'drive' && pdf!.source.unsupported).toBeFalsy();
    const download = fetchFn.calls.find((c) => c.url.includes('alt=media'))!;
    expect((download.init?.headers as Record<string, string>).authorization).toBe('Bearer tok');
    expect(cache.get('p1:2026-10-01T00:00:00Z')).toBe('Deck says: raise prices 5%.');
  });

  it('skips files over the size limit without downloading them', async () => {
    let called = false;
    const { run, fetchFn } = setupDocs({ size: String(MAX_DOCUMENT_BYTES + 1) }, async () => {
      called = true;
      return 'x';
    });
    const [pdf] = await run();
    expect((pdf!.source as { snippet?: string }).snippet).toBe(UNREADABLE.tooLarge);
    expect(called).toBe(false);
    expect(fetchFn.calls.some((c) => c.url.includes('alt=media'))).toBe(false);
  });

  it('says so when a PDF has no text (a scan)', async () => {
    const { run } = setupDocs({ size: '100' }, async () => '  \n ');
    const [pdf] = await run();
    expect(pdf!.text).toBe('');
    expect(pdf!.source.kind === 'drive' && pdf!.source.unsupported).toBe(true);
    expect((pdf!.source as { snippet?: string }).snippet).toBe(UNREADABLE.noText);
  });

  it('a file that fails to extract becomes a card instead of failing the answer', async () => {
    const { run, cache } = setupDocs({ size: '100' }, async () => {
      throw new Error("Couldn't read this PDF");
    });
    const [pdf] = await run();
    expect((pdf!.source as { snippet?: string }).snippet).toBe(UNREADABLE.broken);
    expect(cache.size).toBe(0); // not cached, so a fixed file is retried next time
  });
});

describe('searchDrive sends the relevant part of long files', () => {
  beforeEach(() => clearFolderTreeCache());

  it('uses local embeddings to pick passages instead of the first few thousand characters', async () => {
    const long = [
      ...Array.from({ length: 80 }, (_, i) => `Background paragraph ${i} about the weather.`),
      'Decision: pricing goes up 5% in March.',
      ...Array.from({ length: 80 }, (_, i) => `Appendix paragraph ${i} about the weather.`),
    ].join('\n\n');
    const fetchFn = fakeFetch({
      '/export': () => new Response(long),
      '/files?': (url) => {
        const q = new URL(url).searchParams.get('q')!;
        if (q.includes("mimeType = 'application/vnd.google-apps.folder'"))
          return jsonResponse({ files: [] });
        return jsonResponse({ files: [files.doc] });
      },
    });
    const embed = async (_m: string, input: string[]) =>
      input.map((t) => [t.toLowerCase().includes('pricing') ? 1 : 0, 0.01]);
    const [doc] = await searchDrive(
      {
        drive: new DriveClient(async () => 'tok', fetchFn),
        cache: { get: async () => null, put: async () => undefined },
        complete: async () => '["pricing"]',
        embedder: { embed },
        embedModel: 'nomic-embed-text',
      },
      {
        question: 'What happens to pricing?',
        folderIds: ['root'],
        maxFiles: 1,
        maxCharsPerFile: 800,
      },
    );
    expect(doc!.text).toContain('pricing goes up 5% in March');
    expect(doc!.text.length).toBeLessThanOrEqual(800);
  });
});

describe('Google Sheets: every tab', () => {
  beforeEach(() => clearFolderTreeCache());

  it('exports .xlsx and extracts it on the laptop when the extractor is available', async () => {
    const sheet = {
      id: 's1',
      name: 'Budget',
      mimeType: 'application/vnd.google-apps.spreadsheet',
      modifiedTime: '2026-10-01T00:00:00Z',
    };
    const fetchFn = fakeFetch({
      '/export': () => new Response(new Uint8Array([80, 75])),
      '/files?': (url) => {
        const q = new URL(url).searchParams.get('q')!;
        if (q.includes("mimeType = 'application/vnd.google-apps.folder'"))
          return jsonResponse({ files: [] });
        return jsonResponse({ files: [sheet] });
      },
    });
    const formats: string[] = [];
    const cache = new Map<string, string>();
    const [out] = await searchDrive(
      {
        drive: new DriveClient(
          async () => 'tok',
          fetchFn,
          async (_b, f) => {
            formats.push(f);
            return 'Sheet: Budget\nRent | 4200\n\nSheet: Sites\nUrbana | Downtown';
          },
        ),
        cache: {
          get: async (k: string) => cache.get(k) ?? null,
          put: async (k: string, v: string) => void cache.set(k, v),
        },
        complete: async () => '["budget"]',
      },
      { question: 'budget?', folderIds: ['root'], maxFiles: 1 },
    );
    expect(formats).toEqual(['xlsx']);
    const exportCall = fetchFn.calls.find((c) => c.url.includes('/export'))!;
    expect(new URL(exportCall.url).searchParams.get('mimeType')).toBe(
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    expect(out!.text).toContain('Sheet: Sites');
    expect([...cache.keys()]).toEqual(['s1:2026-10-01T00:00:00Z:all-tabs']);
  });
});
