// Minimal Ollama client (https://github.com/ollama/ollama/blob/main/docs/api.md).
// Ollama runs on the user's laptop; nothing here talks to the internet.
// `fetch` is injectable so tests can run without a real Ollama.
import { appFetch, type Fetch } from './http';

/** The model's context window, in tokens. Prompt budgets in 02-rag/buildPrompt.ts assume it. */
export const DEFAULT_NUM_CTX = 8192;

export const DEFAULT_OLLAMA_URL = 'http://localhost:11434';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface PullProgress {
  status: string;
  /** 0..1 when Ollama reports byte counts, otherwise null. */
  fraction: number | null;
}

export interface ChatStats {
  /** Generated tokens per second, if Ollama reported it. */
  tokensPerSecond: number | null;
}

export class OllamaError extends Error {}

/** Read an NDJSON response body line by line, buffering partial lines across chunks. */
export async function* readNdjson<T>(body: ReadableStream<Uint8Array>): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (line) yield JSON.parse(line) as T;
      }
    }
    const rest = (buffer + decoder.decode()).trim();
    if (rest) yield JSON.parse(rest) as T;
  } finally {
    reader.releaseLock();
  }
}

/** Qwen3 can emit <think>…</think> reasoning. We ask Ollama not to, but strip it if it slips through. */
export function stripThinking(text: string): string {
  return text.replace(/<think>[\s\S]*?(<\/think>|$)/g, '').replace(/^\s+/, '');
}

/** Ollama treats `qwen3:8b` and `qwen3:8b` + digest variants as the same; `name` may omit `:latest`. */
export function sameModel(a: string, b: string): boolean {
  const norm = (m: string) => (m.includes(':') ? m : `${m}:latest`);
  return norm(a) === norm(b);
}

export class OllamaClient {
  constructor(
    private readonly baseUrl = DEFAULT_OLLAMA_URL,
    private readonly fetchFn: Fetch = appFetch(),
  ) {}

  /** Returns Ollama's version string, or null if it isn't running. */
  async version(): Promise<string | null> {
    try {
      const res = await this.fetchFn(`${this.baseUrl}/api/version`);
      if (!res.ok) return null;
      const data = (await res.json()) as { version?: string };
      return data.version ?? 'unknown';
    } catch {
      return null;
    }
  }

  async listModels(): Promise<string[]> {
    const res = await this.fetchFn(`${this.baseUrl}/api/tags`);
    if (!res.ok) throw new OllamaError(`Ollama /api/tags failed: ${res.status}`);
    const data = (await res.json()) as { models?: { name: string }[] };
    return (data.models ?? []).map((m) => m.name);
  }

  async hasModel(model: string): Promise<boolean> {
    return (await this.listModels()).some((m) => sameModel(m, model));
  }

  /** Pull a model, reporting progress. Resolves when the pull finishes. */
  async pull(model: string, onProgress?: (p: PullProgress) => void, signal?: AbortSignal) {
    const res = await this.fetchFn(`${this.baseUrl}/api/pull`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, stream: true }),
      signal,
    });
    if (!res.ok || !res.body) throw new OllamaError(`Could not pull ${model}: ${res.status}`);
    for await (const ev of readNdjson<{
      status?: string;
      total?: number;
      completed?: number;
      error?: string;
    }>(res.body)) {
      if (ev.error) throw new OllamaError(ev.error);
      const fraction = ev.total && ev.completed != null ? ev.completed / ev.total : null;
      onProgress?.({ status: ev.status ?? '', fraction });
    }
  }

  /**
   * Stream a chat completion. `onToken` receives each text delta.
   * Returns the full text (with any <think> block removed) and stats.
   */
  async chatStream(opts: {
    model: string;
    messages: ChatMessage[];
    onToken?: (delta: string) => void;
    signal?: AbortSignal;
    numCtx?: number;
  }): Promise<{ text: string; stats: ChatStats }> {
    const res = await this.fetchFn(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        stream: true,
        think: false,
        options: { num_ctx: opts.numCtx ?? DEFAULT_NUM_CTX },
      }),
      signal: opts.signal,
    });
    if (!res.ok || !res.body) throw new OllamaError(`Chat failed: ${res.status}`);
    let text = '';
    let stats: ChatStats = { tokensPerSecond: null };
    for await (const ev of readNdjson<{
      message?: { content?: string };
      done?: boolean;
      eval_count?: number;
      eval_duration?: number;
      error?: string;
    }>(res.body)) {
      if (ev.error) throw new OllamaError(ev.error);
      const delta = ev.message?.content ?? '';
      if (delta) {
        text += delta;
        opts.onToken?.(delta);
      }
      if (ev.done && ev.eval_count && ev.eval_duration) {
        stats = { tokensPerSecond: ev.eval_count / (ev.eval_duration / 1e9) };
      }
    }
    return { text: stripThinking(text), stats };
  }

  /** Non-streaming completion, used for small helper calls like query rewriting. */
  async complete(model: string, messages: ChatMessage[], signal?: AbortSignal): Promise<string> {
    const res = await this.fetchFn(`${this.baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, messages, stream: false, think: false }),
      signal,
    });
    if (!res.ok) throw new OllamaError(`Completion failed: ${res.status}`);
    const data = (await res.json()) as { message?: { content?: string } };
    return stripThinking(data.message?.content ?? '');
  }

  /** Embed one or more texts locally. */
  async embed(model: string, input: string[]): Promise<number[][]> {
    if (input.length === 0) return [];
    const res = await this.fetchFn(`${this.baseUrl}/api/embed`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ model, input }),
    });
    if (!res.ok) throw new OllamaError(`Embedding failed: ${res.status}`);
    const data = (await res.json()) as { embeddings?: number[][] };
    if (!data.embeddings || data.embeddings.length !== input.length) {
      throw new OllamaError('Ollama returned the wrong number of embeddings');
    }
    return data.embeddings;
  }
}

let shared: OllamaClient | null = null;
export function ollama(): OllamaClient {
  shared ??= new OllamaClient(import.meta.env.VITE_OLLAMA_URL || DEFAULT_OLLAMA_URL);
  return shared;
}
