// One place that decides which fetch to use.
// Inside the Tauri app we use the Rust-side HTTP client (@tauri-apps/plugin-http):
// it isn't subject to browser CORS, which matters for Ollama on localhost and Google APIs.
// Allowed hosts are listed in src-tauri/capabilities/default.json.
import { fetch as tauriFetch } from '@tauri-apps/plugin-http';

export type Fetch = typeof fetch;

export function isTauri(): boolean {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
}

export function appFetch(): Fetch {
  return isTauri() ? (tauriFetch as Fetch) : globalThis.fetch.bind(globalThis);
}
