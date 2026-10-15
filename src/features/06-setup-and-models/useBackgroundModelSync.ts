// On every launch: if remote config names a model this laptop doesn't have, pull it quietly.
// This is how "change a row in app_config -> everyone upgrades" works.
import { useEffect, useState } from 'react';
import { requiredModels, type AppConfig } from '@/lib/config';
import { systemInfo } from '@/lib/native';
import { ollama } from '@/lib/ollama';
import { ensureModels, type ModelStatus } from './modelManager';

export function useBackgroundModelSync(config: AppConfig, enabled: boolean) {
  const [status, setStatus] = useState<ModelStatus | null>(null);
  const [chatModel, setChatModel] = useState<string>(config.chatModel);
  /** The models this laptop needs are all present (so background embedding can run). */
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    const ctrl = new AbortController();
    void (async () => {
      const sys = await systemInfo();
      const wanted = requiredModels(config, sys.totalMemoryBytes);
      setChatModel(wanted[0]!);
      if ((await ollama().version()) === null) return;
      const ok = await ensureModels(
        ollama(),
        wanted,
        (s) => setStatus(s.state === 'present' ? null : s),
        ctrl.signal,
      )
        .then(() => true)
        .catch(() => false);
      if (ok && !ctrl.signal.aborted) setReady(true);
    })();
    return () => ctrl.abort();
  }, [config, enabled]);

  return { pulling: status?.state === 'pulling' ? status : null, chatModel, ready };
}
