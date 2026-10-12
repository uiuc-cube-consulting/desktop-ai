// Live health of the local model, for the always-visible status pill. Unlike
// useOllamaStatus (which stops once Ollama is found), this keeps checking, so the pill
// turns red if Ollama quits mid-session.
import { useEffect, useState } from 'react';
import type { LocalModelState } from '@/components/StatusPill';
import { ollama, sameModel } from '@/lib/ollama';

export function useOllamaHealth(chatModel: string, pulling: boolean, upMs = 20000, downMs = 4000) {
  const [state, setState] = useState<LocalModelState>('checking');
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      let next: LocalModelState = 'down';
      if ((await ollama().version()) !== null) {
        const models = await ollama()
          .listModels()
          .catch(() => [] as string[]);
        next = models.some((m) => sameModel(m, chatModel)) ? 'ok' : 'loading';
      }
      if (stopped) return;
      setState(next);
      timer = setTimeout(tick, next === 'ok' ? upMs : downMs);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [chatModel, upMs, downMs]);
  return pulling && state !== 'down' ? 'loading' : state;
}
