// On every launch: if remote config names a model this laptop doesn't have, pull it quietly.
// This is how "change a row in app_config -> everyone upgrades" works.
// #16: the user may pick a different exec-approved chat model in Settings. That pick is
// only ever downloaded after the user confirms (see `download`), never quietly here.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { allowedChatModels, pickChatModel, type AppConfig } from '@/lib/config';
import { systemInfo } from '@/lib/native';
import { ollama } from '@/lib/ollama';
import { loadSavedChoice, resolveChatModel, saveChoice } from '../26-model-picker/modelChoice';
import { ensureModels, type ModelStatus } from './modelManager';

/** What Settings needs to show and change the chat model (#16). */
export interface ModelPicker {
  /** Exec-approved chat models, in config order. */
  allowed: string[];
  /** What "Automatic" means on this laptop (RAM-based), once known. */
  autoModel: string | null;
  /** The user's saved pick, or null for Automatic. */
  choice: string | null;
  /** Switch to an already-downloaded model, or null for Automatic. */
  choose: (model: string | null) => void;
  /** Download a picked model (after the user confirmed), then switch to it. */
  download: (model: string) => void;
  /** Progress or error of a download started from Settings. */
  downloading: ModelStatus | null;
}

export function useBackgroundModelSync(config: AppConfig, enabled: boolean) {
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [chatModel, setChatModel] = useState<string>(config.chatModel);
  const [autoModel, setAutoModel] = useState<string | null>(null);
  const [choice, setChoice] = useState<string | null>(loadSavedChoice);
  const [downloading, setDownloading] = useState<ModelStatus | null>(null);
  /** The models this laptop needs are all present (so background embedding can run). */
  const [ready, setReady] = useState(false);
  const pullRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void (async () => {
      const sys = await systemInfo();
      const auto = pickChatModel(config, sys.totalMemoryBytes);
      const resolved = resolveChatModel(config, sys.totalMemoryBytes, choice);
      if (ctrl.signal.aborted) return;
      setAutoModel(auto);
      if (resolved.staleSaved) {
        // Execs removed the model this user picked: forget it (this effect re-runs with null).
        saveChoice(null);
        setChoice(null);
        return;
      }
      let chat = resolved.model;
      const running = (await ollama().version()) !== null;
      // A picked model that has since been deleted from Ollama isn't re-pulled silently:
      // use the RAM-based default until the user downloads it again from Settings.
      if (running && resolved.source === 'saved') {
        const have = await ollama()
          .hasModel(chat)
          .catch(() => true);
        if (!have) chat = auto;
      }
      if (ctrl.signal.aborted) return;
      setChatModel(chat);
      if (!running) return;
      const ok = await ensureModels(
        ollama(),
        [chat, config.embedModel],
        (s) => setStatus(s.state === 'present' ? null : s),
        ctrl.signal,
      )
        .then(() => true)
        .catch(() => false);
      if (ok && !ctrl.signal.aborted) setReady(true);
    })();
    return () => ctrl.abort();
  }, [config, enabled, choice]);

  // Stop a Settings download if the app shell unmounts (e.g. sign-out).
  useEffect(() => () => pullRef.current?.abort(), []);

  const choose = useCallback((model: string | null) => {
    saveChoice(model);
    setChoice(model);
  }, []);

  const download = useCallback(
    (model: string) => {
      pullRef.current?.abort();
      const ctrl = new AbortController();
      pullRef.current = ctrl;
      setDownloading({ model, state: 'pulling', progress: { status: 'starting', fraction: 0 } });
      void ensureModels(
        ollama(),
        [model],
        (s) => {
          if (ctrl.signal.aborted) return;
          if (s.state === 'pulling' || s.state === 'error') setDownloading(s);
        },
        ctrl.signal,
      )
        .then((ok) => {
          if (ctrl.signal.aborted || !ok) return; // an error status is already showing
          setDownloading(null);
          choose(model);
        })
        .catch((e: unknown) => {
          if (ctrl.signal.aborted) return;
          setDownloading({
            model,
            state: 'error',
            error: e instanceof Error ? e.message : String(e),
          });
        });
    },
    [choose],
  );

  const allowed = useMemo(() => allowedChatModels(config), [config]);
  const picker: ModelPicker = useMemo(
    () => ({ allowed, autoModel, choice, choose, download, downloading }),
    [allowed, autoModel, choice, choose, download, downloading],
  );

  return { pulling: status?.state === 'pulling' ? status : null, chatModel, ready, picker };
}
