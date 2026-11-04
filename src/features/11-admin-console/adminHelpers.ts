// Pure helpers for the admin console: parsing what execs paste, validating config values,
// and turning database errors into sentences. No Supabase calls here (see adminApi.ts).
import { parseAllowedModels, parseConfig, type AppConfig } from '@/lib/config';

/** Drive folder IDs are long URL-safe strings (shared drives start with 0A…). */
const FOLDER_ID_RE = /^[A-Za-z0-9_-]{10,}$/;

/**
 * The folder ID from whatever an exec pastes: a folder URL (`/drive/folders/<id>`, also with
 * `/u/0/`), an `?id=<id>` link, or the bare ID. Returns null if it isn't a folder link.
 */
export function parseDriveFolderId(input: string): string | null {
  const raw = input.trim();
  if (!raw) return null;
  if (FOLDER_ID_RE.test(raw)) return raw;
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!/(^|\.)drive\.google\.com$/.test(url.hostname)) return null;
  const m = url.pathname.match(/\/folders\/([A-Za-z0-9_-]+)/);
  const id = m?.[1] ?? url.searchParams.get('id');
  return id && FOLDER_ID_RE.test(id) ? id : null;
}

export function driveFolderUrl(id: string): string {
  return `https://drive.google.com/drive/folders/${id}`;
}

export function normalizeEmail(input: string): string {
  return input.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email);
}

/** Splits a pasted list (commas, semicolons, spaces or new lines) into unique emails. */
export function parseEmailList(input: string): { valid: string[]; invalid: string[] } {
  const seen = new Set<string>();
  const valid: string[] = [];
  const invalid: string[] = [];
  for (const part of input.split(/[\s,;]+/)) {
    // "Name <email>" from a mail client.
    const email = normalizeEmail(part.replace(/^<|>$/g, ''));
    if (!email || seen.has(email)) continue;
    seen.add(email);
    (isValidEmail(email) ? valid : invalid).push(email);
  }
  return { valid, invalid };
}

export interface ConfigField {
  key: string;
  field: keyof AppConfig;
  label: string;
  help: string;
  kind: 'model' | 'models' | 'number' | 'version';
  warning?: string;
}

/** The `app_config` keys the app reads, in the order the admin console shows them. */
export const CONFIG_FIELDS: ConfigField[] = [
  {
    key: 'chat_model',
    field: 'chatModel',
    label: 'Chat model',
    help: 'Ollama model for laptops with enough memory. Laptops download it on next launch.',
    kind: 'model',
  },
  {
    key: 'chat_model_small',
    field: 'chatModelSmall',
    label: 'Chat model (small laptops)',
    help: 'Used on laptops with less memory than the cut-off below.',
    kind: 'model',
  },
  {
    key: 'chat_models_allowed',
    field: 'chatModelsAllowed',
    label: 'Extra chat models',
    help: 'Other models people may pick in Settings → Local AI, separated by commas. Leave empty to offer only the two above. A laptop only downloads one when its user picks it.',
    kind: 'models',
  },
  {
    key: 'small_model_max_ram_gb',
    field: 'smallModelMaxRamGb',
    label: 'Memory cut-off (GB)',
    help: 'Laptops with less memory than this get the small chat model.',
    kind: 'number',
  },
  {
    key: 'embed_model',
    field: 'embedModel',
    label: 'Embedding model',
    help: 'Turns notes and chats into vectors for search.',
    kind: 'model',
    warning:
      'Only switch to another 768-dimension model. After a change, older chats stop showing up in answers until they are re-embedded.',
  },
  {
    key: 'retrieval_match_count',
    field: 'retrievalMatchCount',
    label: 'Sources per answer',
    help: 'How many note and chat passages the assistant reads for each question.',
    kind: 'number',
  },
  {
    key: 'drive_max_files',
    field: 'driveMaxFiles',
    label: 'Drive files per answer',
    help: 'How many Drive files the assistant opens for each question.',
    kind: 'number',
  },
  {
    key: 'min_app_version',
    field: 'minAppVersion',
    label: 'Minimum app version',
    help: 'Older apps refuse to chat until they update. Use it after a security fix.',
    kind: 'version',
  },
];

/**
 * Validate a value typed into the admin console with the same rules the app uses to read it
 * (`parseConfig`), so an exec can't save something every laptop would then ignore.
 */
export function validateConfigValue(
  f: ConfigField,
  input: string,
): { ok: true; value: string | number | string[] } | { ok: false; error: string } {
  const raw = input.trim();
  if (f.kind === 'models') {
    const items = [...new Set(raw.split(/[\s,]+/).filter(Boolean))];
    const parsed = parseAllowedModels(items);
    if (parsed && parsed.length === items.length) return { ok: true, value: parsed };
    return {
      ok: false,
      error: 'List exact Ollama tags separated by commas, like qwen3:14b, gemma3:4b (at most 10).',
    };
  }
  const value = f.kind === 'number' ? Number(raw) : raw;
  const parsed = parseConfig([{ key: f.key, value }]);
  if (raw !== '' && parsed[f.field] === value) return { ok: true, value };
  return {
    ok: false,
    error:
      f.kind === 'number'
        ? 'Enter a number greater than 0.'
        : f.kind === 'version'
          ? 'Use a version like 1.0.0.'
          : 'Use an exact Ollama tag, like qwen3:8b.',
  };
}

/** A sentence for a Supabase/Postgres error, for toasts and inline errors. */
export function friendlyDbError(e: { code?: string; message: string }): string {
  const msg = e.message ?? String(e);
  if (e.code === '42501' || /row-level security|permission denied/i.test(msg))
    return 'Only execs can do this.';
  if (e.code === '23505') {
    if (msg.includes('project_members_one_pm')) return 'This project already has a PM.';
    if (msg.includes('projects_semester_id_name_key'))
      return 'There’s already a project with that name this semester.';
    if (msg.includes('semesters_name_key')) return 'There’s already a semester with that name.';
    if (msg.includes('allowed_emails_pkey')) return 'That email is already on the list.';
    return 'That already exists.';
  }
  if (e.code === '23514' && /semesters_check/.test(msg))
    return 'The end date must be after the start date.';
  if (e.code === '23503' && /projects_semester_id_fkey/.test(msg))
    return 'This semester still has projects, so it can’t be deleted.';
  return msg;
}
