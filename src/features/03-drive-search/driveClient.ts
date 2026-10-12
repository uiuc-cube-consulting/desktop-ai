// Thin Google Drive v3 client. Every call uses the signed-in user's OWN token, so it can
// only ever see files that user already has access to in Drive.
import type { Fetch } from '@/lib/http';
import { GoogleAuthExpiredError } from '@/lib/auth/google';

const API = 'https://www.googleapis.com/drive/v3';

export interface DriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime: string;
  webViewLink?: string;
}

export const GOOGLE_DOC = 'application/vnd.google-apps.document';
export const GOOGLE_SHEET = 'application/vnd.google-apps.spreadsheet';
export const GOOGLE_SLIDES = 'application/vnd.google-apps.presentation';
export const FOLDER = 'application/vnd.google-apps.folder';

/** How we can get text out of a file, or null if we can't yet (PDF/DOCX/PPTX: see issue). */
export function extractionFor(
  mimeType: string,
): { kind: 'export'; mime: string } | { kind: 'download' } | null {
  if (mimeType === GOOGLE_DOC) return { kind: 'export', mime: 'text/plain' };
  if (mimeType === GOOGLE_SLIDES) return { kind: 'export', mime: 'text/plain' };
  if (mimeType === GOOGLE_SHEET) return { kind: 'export', mime: 'text/csv' }; // first sheet only
  if (mimeType.startsWith('text/') || mimeType === 'application/json') return { kind: 'download' };
  return null;
}

/** Escape a value for a Drive `q` string literal. */
export function escapeQ(value: string): string {
  return value.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

export function buildSearchQuery(keywords: string, folderIds: string[]): string {
  const parents = folderIds.map((id) => `'${escapeQ(id)}' in parents`).join(' or ');
  return `fullText contains '${escapeQ(keywords)}' and trashed = false and mimeType != '${FOLDER}' and (${parents})`;
}

export class DriveClient {
  constructor(
    private readonly getToken: () => Promise<string>,
    private readonly fetchFn: Fetch,
  ) {}

  private async get(path: string, params: Record<string, string>, signal?: AbortSignal) {
    const token = await this.getToken();
    const url = `${API}${path}?${new URLSearchParams(params).toString()}`;
    const res = await this.fetchFn(url, { headers: { authorization: `Bearer ${token}` }, signal });
    if (res.status === 401) throw new GoogleAuthExpiredError();
    if (res.status === 403) {
      const body = await res.text();
      if (
        body.includes('insufficientPermissions') ||
        body.includes('ACCESS_TOKEN_SCOPE_INSUFFICIENT')
      ) {
        throw new GoogleAuthExpiredError(
          'Drive permission is missing. Reconnect Google and allow Drive access.',
        );
      }
      throw new Error(`Drive request failed (403): ${body.slice(0, 200)}`);
    }
    if (!res.ok) throw new Error(`Drive request failed (${res.status})`);
    return res;
  }

  private static readonly common = {
    supportsAllDrives: 'true',
    includeItemsFromAllDrives: 'true',
  };

  async listChildFolders(folderId: string, signal?: AbortSignal): Promise<string[]> {
    const ids: string[] = [];
    let pageToken: string | undefined;
    do {
      const res = await this.get(
        '/files',
        {
          ...DriveClient.common,
          q: `'${escapeQ(folderId)}' in parents and mimeType = '${FOLDER}' and trashed = false`,
          fields: 'nextPageToken, files(id)',
          pageSize: '200',
          ...(pageToken ? { pageToken } : {}),
        },
        signal,
      );
      const data = (await res.json()) as { files?: { id: string }[]; nextPageToken?: string };
      ids.push(...(data.files ?? []).map((f) => f.id));
      pageToken = data.nextPageToken;
    } while (pageToken);
    return ids;
  }

  async search(q: string, pageSize: number, signal?: AbortSignal): Promise<DriveFile[]> {
    const res = await this.get(
      '/files',
      {
        ...DriveClient.common,
        q,
        pageSize: String(pageSize),
        fields: 'files(id, name, mimeType, modifiedTime, webViewLink)',
      },
      signal,
    );
    const data = (await res.json()) as { files?: DriveFile[] };
    return data.files ?? [];
  }

  async extractText(file: DriveFile, signal?: AbortSignal): Promise<string | null> {
    const how = extractionFor(file.mimeType);
    if (!how) return null;
    const res =
      how.kind === 'export'
        ? await this.get(
            `/files/${encodeURIComponent(file.id)}/export`,
            { mimeType: how.mime },
            signal,
          )
        : await this.get(
            `/files/${encodeURIComponent(file.id)}`,
            { ...DriveClient.common, alt: 'media' },
            signal,
          );
    return res.text();
  }
}
