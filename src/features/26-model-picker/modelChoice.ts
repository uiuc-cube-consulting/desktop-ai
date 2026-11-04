// #16 Model picker: which chat model this laptop uses.
// Default is RAM-based (pickChatModel). A user can override it in Settings, but only with
// a model execs approved in app_config. If execs later remove that model, we fall back.
import { allowedChatModels, pickChatModel, type AppConfig } from '@/lib/config';

const STORAGE_KEY = 'cube.chat_model_choice.v1';

/** The user's saved pick, or null for "Automatic". localStorage is fine: not sensitive. */
export function loadSavedChoice(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Save a pick; null clears it (back to Automatic). */
export function saveChoice(model: string | null): void {
  try {
    if (model) localStorage.setItem(STORAGE_KEY, model);
    else localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable */
  }
}

export interface ResolvedChoice {
  /** The chat model to use. */
  model: string;
  /** 'saved' = the user's pick; 'auto' = the RAM-based default. */
  source: 'saved' | 'auto';
  /** A pick was saved but is no longer exec-approved. Caller should clear it. */
  staleSaved: boolean;
}

export function resolveChatModel(
  cfg: AppConfig,
  totalMemoryBytes: number,
  saved: string | null,
): ResolvedChoice {
  const auto = pickChatModel(cfg, totalMemoryBytes);
  if (saved && allowedChatModels(cfg).includes(saved)) {
    return { model: saved, source: 'saved', staleSaved: false };
  }
  return { model: auto, source: 'auto', staleSaved: saved !== null };
}
