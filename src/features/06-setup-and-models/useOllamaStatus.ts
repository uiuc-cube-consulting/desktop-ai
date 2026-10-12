import { useCallback, useEffect, useState } from 'react';
import { ollama } from '@/lib/ollama';

/** Polls Ollama while it's down so the UI recovers as soon as the user starts it. */
export function useOllamaStatus(pollMs = 4000) {
  const [version, setVersion] = useState<string | null | undefined>(undefined);
  const check = useCallback(async () => {
    const v = await ollama().version();
    setVersion(v);
    return v;
  }, []);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;
    const tick = async () => {
      const v = await check();
      if (!stopped && v === null) timer = setTimeout(tick, pollMs);
    };
    void tick();
    return () => {
      stopped = true;
      if (timer) clearTimeout(timer);
    };
  }, [check, pollMs]);
  return {
    running: version ? true : version === null ? false : undefined,
    version,
    recheck: check,
  };
}
