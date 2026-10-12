// Make sure the configured models are on this laptop. Pulls whatever is missing.
import type { OllamaClient, PullProgress } from '@/lib/ollama';
import { sameModel } from '@/lib/ollama';

export interface ModelStatus {
  model: string;
  state: 'present' | 'missing' | 'pulling' | 'done' | 'error';
  progress?: PullProgress;
  error?: string;
}

export async function missingModels(client: OllamaClient, wanted: string[]): Promise<string[]> {
  const have = await client.listModels();
  return wanted.filter((w) => !have.some((h) => sameModel(h, w)));
}

/** Pull missing models one at a time (Ollama downloads are bandwidth-bound anyway). */
export async function ensureModels(
  client: OllamaClient,
  wanted: string[],
  onStatus: (s: ModelStatus) => void,
  signal?: AbortSignal,
): Promise<boolean> {
  const missing = await missingModels(client, wanted);
  for (const m of wanted) if (!missing.includes(m)) onStatus({ model: m, state: 'present' });
  let ok = true;
  for (const model of missing) {
    onStatus({ model, state: 'pulling', progress: { status: 'starting', fraction: 0 } });
    try {
      await client.pull(
        model,
        (progress) => onStatus({ model, state: 'pulling', progress }),
        signal,
      );
      onStatus({ model, state: 'done' });
    } catch (e) {
      ok = false;
      onStatus({ model, state: 'error', error: e instanceof Error ? e.message : String(e) });
    }
  }
  return ok;
}

const SETUP_KEY = 'cube.setup.complete.v1';
export const setupFlag = {
  get: () => {
    try {
      return localStorage.getItem(SETUP_KEY) === '1';
    } catch {
      return false;
    }
  },
  set: () => {
    try {
      localStorage.setItem(SETUP_KEY, '1');
    } catch {
      /* ignore */
    }
  },
};
