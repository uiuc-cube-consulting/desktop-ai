// Remote config: the `app_config` table in Supabase. Execs change a row there and every
// app picks it up on next launch (e.g. switch everyone to a new Qwen model).
// This file only parses + validates; loading lives in loadConfig() below.
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from './database.types';
import { compareVersions } from './version';

export interface AppConfig {
  chatModel: string;
  chatModelSmall: string;
  /** Extra exec-approved chat models users may pick in Settings (#16). Optional key. */
  chatModelsAllowed: string[];
  embedModel: string;
  embedDimensions: number;
  smallModelMaxRamGb: number;
  minAppVersion: string;
  retrievalMatchCount: number;
  driveMaxFiles: number;
}

/** Used when Supabase is unreachable and nothing is cached. Mirrors migrations/*_defaults.sql. */
export const DEFAULT_CONFIG: AppConfig = {
  chatModel: 'qwen3:8b',
  chatModelSmall: 'qwen3:4b',
  chatModelsAllowed: [],
  embedModel: 'nomic-embed-text',
  embedDimensions: 768,
  smallModelMaxRamGb: 16,
  minAppVersion: '0.0.0',
  retrievalMatchCount: 8,
  driveMaxFiles: 3,
};

type ScalarField = Exclude<keyof AppConfig, 'chatModelsAllowed'>;

const KEYS: Record<string, ScalarField> = {
  chat_model: 'chatModel',
  chat_model_small: 'chatModelSmall',
  embed_model: 'embedModel',
  embed_dimensions: 'embedDimensions',
  small_model_max_ram_gb: 'smallModelMaxRamGb',
  min_app_version: 'minAppVersion',
  retrieval_match_count: 'retrievalMatchCount',
  drive_max_files: 'driveMaxFiles',
};

// Ollama model tags: letters, digits, . _ - / and an optional :tag. Rejects anything odd
// so a bad config row can't turn into a strange request.
const MODEL_RE = /^[a-z0-9][a-z0-9._\-/]*(:[a-z0-9._-]+)?$/i;

/** Cap so a bad row can't flood the Settings dropdown. */
const MAX_ALLOWED_MODELS = 10;

/**
 * `chat_models_allowed` is a jsonb array of model tags. Invalid entries are dropped
 * (same "ignore bad values" policy as the other keys); a non-array value is ignored.
 */
export function parseAllowedModels(value: unknown): string[] | null {
  let v = value;
  if (typeof v === 'string') {
    try {
      v = JSON.parse(v); // tolerate a JSON string stored in the jsonb column
    } catch {
      return null;
    }
  }
  if (!Array.isArray(v)) return null;
  const out: string[] = [];
  for (const item of v) {
    if (typeof item !== 'string') continue;
    const m = item.trim();
    if (MODEL_RE.test(m) && !out.includes(m)) out.push(m);
    if (out.length >= MAX_ALLOWED_MODELS) break;
  }
  return out;
}

/** Turn `app_config` rows into a validated AppConfig. Unknown keys and bad values are ignored. */
export function parseConfig(rows: { key: string; value: unknown }[]): AppConfig {
  const cfg: AppConfig = { ...DEFAULT_CONFIG, chatModelsAllowed: [] };
  for (const { key, value } of rows) {
    if (key === 'chat_models_allowed') {
      const list = parseAllowedModels(value);
      if (list) cfg.chatModelsAllowed = list;
      continue;
    }
    const field = KEYS[key];
    if (!field) continue;
    const current = cfg[field];
    if (typeof current === 'number') {
      const n = typeof value === 'number' ? value : Number(value);
      if (Number.isFinite(n) && n > 0) (cfg[field] as number) = n;
    } else if (typeof value === 'string' && value.trim()) {
      const v = value.trim();
      if (field === 'minAppVersion' ? /^\d+(\.\d+)*$/.test(v) : MODEL_RE.test(v)) {
        (cfg[field] as string) = v;
      }
    }
  }
  return cfg;
}

/** Every chat model users may pick: the two configured ones plus `chat_models_allowed`. */
export function allowedChatModels(cfg: AppConfig): string[] {
  const list = [cfg.chatModel, cfg.chatModelSmall, ...(cfg.chatModelsAllowed ?? [])];
  return [...new Set(list.filter(Boolean))];
}

/** Machines under the RAM threshold get the small chat model. */
export function pickChatModel(cfg: AppConfig, totalMemoryBytes: number): string {
  const gb = totalMemoryBytes / 1024 ** 3;
  // 16 GB machines report slightly under 16 GiB; give 0.5 GB of slack.
  return gb + 0.5 < cfg.smallModelMaxRamGb ? cfg.chatModelSmall : cfg.chatModel;
}

export function requiredModels(cfg: AppConfig, totalMemoryBytes: number): string[] {
  return [pickChatModel(cfg, totalMemoryBytes), cfg.embedModel];
}

export function isAppVersionSupported(appVersion: string, cfg: AppConfig): boolean {
  return compareVersions(appVersion, cfg.minAppVersion) >= 0;
}

const CACHE_KEY = 'cube.app_config.v1';

/** Load config from Supabase; fall back to the last good copy, then to defaults. */
export async function loadConfig(
  supabase: SupabaseClient<Database>,
): Promise<{ config: AppConfig; source: 'remote' | 'cached' | 'default' }> {
  const { data, error } = await supabase.from('app_config').select('key, value');
  if (!error && data && data.length > 0) {
    const config = parseConfig(data);
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(config)); // not secret: model names only
    } catch {
      /* storage unavailable */
    }
    return { config, source: 'remote' };
  }
  try {
    const cached = localStorage.getItem(CACHE_KEY);
    // Older caches have no chatModelsAllowed; the DEFAULT_CONFIG spread fills it with [].
    if (cached) return { config: { ...DEFAULT_CONFIG, ...JSON.parse(cached) }, source: 'cached' };
  } catch {
    /* ignore */
  }
  return { config: DEFAULT_CONFIG, source: 'default' };
}
