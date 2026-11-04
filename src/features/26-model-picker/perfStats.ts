// #16: "recent speed" in Settings. useChat records each answer's tokens/sec (from
// ChatStats.tokensPerSecond); Settings shows the average of the last few, per model.
// Kept per model because a 4B and an 8B model run at very different speeds.

const STORAGE_KEY = 'cube.tokens_per_second.v1';
/** How many recent answers the average covers. */
export const KEEP_LAST = 10;

type Store = Record<string, number[]>;

function read(): Store {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : {};
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Store) : {};
  } catch {
    return {};
  }
}

function samples(store: Store, model: string): number[] {
  const list = store[model];
  return Array.isArray(list)
    ? list.filter((n): n is number => typeof n === 'number' && Number.isFinite(n) && n > 0)
    : [];
}

/** Remember one answer's speed. Ignores missing or nonsense values. */
export function recordTokensPerSecond(model: string, tokensPerSecond: number | null): void {
  if (tokensPerSecond == null || !Number.isFinite(tokensPerSecond) || tokensPerSecond <= 0) return;
  const store = read();
  store[model] = [...samples(store, model), tokensPerSecond].slice(-KEEP_LAST);
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {
    /* storage unavailable */
  }
}

/** Average tokens/sec over the last KEEP_LAST answers with this model, or null if none yet. */
export function recentTokensPerSecond(model: string): { average: number; count: number } | null {
  const list = samples(read(), model);
  if (list.length === 0) return null;
  return { average: list.reduce((a, b) => a + b, 0) / list.length, count: list.length };
}
