// Typed wrappers around the Rust commands in src-tauri/src. When running outside Tauri
// (plain `vite` in a browser, or tests) they fall back to in-memory stand-ins so the UI
// still loads. Nothing sensitive is ever written to localStorage.
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { isTauri } from './http';

const memory = new Map<string, string>();

export const secrets = {
  async get(key: string): Promise<string | null> {
    if (!isTauri()) return memory.get(key) ?? null;
    return invoke<string | null>('secret_get', { key });
  },
  async set(key: string, value: string): Promise<void> {
    if (!isTauri()) return void memory.set(key, value);
    return invoke('secret_set', { key, value });
  },
  async remove(key: string): Promise<void> {
    if (!isTauri()) return void memory.delete(key);
    return invoke('secret_delete', { key });
  },
};

/**
 * Text from a PDF / Word / PowerPoint file, extracted on the laptop (src-tauri/src/extract.rs).
 * Returns '' when the file has no text (e.g. a scanned PDF). Tauri-only.
 */
export async function extractDocument(
  bytes: Uint8Array,
  format: 'pdf' | 'docx' | 'pptx' | 'xlsx',
): Promise<string> {
  if (!isTauri()) throw new Error('Reading PDF/Word/PowerPoint needs the desktop app.');
  return invoke<string>('extract_document', bytes, { headers: { format } });
}

export interface SystemInfo {
  os: string;
  arch: string;
  totalMemoryBytes: number;
}

export async function systemInfo(): Promise<SystemInfo> {
  if (!isTauri()) {
    // Browser dev mode: assume a 16 GB machine.
    return { os: 'browser', arch: 'unknown', totalMemoryBytes: 16 * 1024 ** 3 };
  }
  return invoke<SystemInfo>('system_info');
}

const memCache = new Map<string, string>();

/** On-disk cache for extracted Drive text (app data dir). */
export const textCache = {
  async get(key: string): Promise<string | null> {
    if (!isTauri()) return memCache.get(key) ?? null;
    return invoke<string | null>('cache_get', { key });
  },
  async put(key: string, value: string): Promise<void> {
    if (!isTauri()) return void memCache.set(key, value);
    return invoke('cache_put', { key, value });
  },
  async clear(): Promise<void> {
    if (!isTauri()) return void memCache.clear();
    return invoke('cache_clear');
  },
};

/**
 * Start the one-shot loopback listener and resolve with the redirect URL Google sends the
 * browser back to. `onPort` gets the bound port so the caller can build redirect_uri.
 */
export async function oauthLoopback(onPort: (port: number) => Promise<void>): Promise<URL> {
  let resolveUrl!: (u: URL) => void;
  let rejectUrl!: (e: Error) => void;
  const result = new Promise<URL>((res, rej) => {
    resolveUrl = res;
    rejectUrl = rej;
  });
  // Register listeners BEFORE binding the port so the callback can't be missed.
  const unCallback = await listen<string>('oauth://callback', (e) =>
    resolveUrl(new URL(e.payload)),
  );
  const unTimeout = await listen('oauth://timeout', () =>
    rejectUrl(new Error('Sign-in timed out. Please try again.')),
  );
  try {
    const port = await invoke<number>('oauth_listen');
    await onPort(port);
    return await result;
  } finally {
    unCallback();
    unTimeout();
  }
}
