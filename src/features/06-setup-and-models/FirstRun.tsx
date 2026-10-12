// First-run setup: system check -> Ollama -> models -> sign in.
import { openUrl } from '@tauri-apps/plugin-opener';
import { useEffect, useState } from 'react';
import { DEFAULT_CONFIG, requiredModels, pickChatModel, type AppConfig } from '@/lib/config';
import { isTauri } from '@/lib/http';
import { systemInfo, type SystemInfo } from '@/lib/native';
import { ollama } from '@/lib/ollama';
import { Button, ErrorNote, ProgressBar, Spinner } from '@/lib/ui';
import { ensureModels, setupFlag, type ModelStatus } from './modelManager';
import { SignIn } from './SignIn';
import { useOllamaStatus } from './useOllamaStatus';

const OLLAMA_DOWNLOAD = 'https://ollama.com/download';

function Step({
  n,
  title,
  done,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-lg border border-slate-200 p-4">
      <h2 className="mb-2 flex items-center gap-2 font-semibold">
        <span
          className={`flex h-6 w-6 items-center justify-center rounded-full text-xs ${done ? 'bg-green-600 text-white' : 'bg-slate-200'}`}
        >
          {done ? '✓' : n}
        </span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export function FirstRun({
  signedIn,
  config = DEFAULT_CONFIG,
  onDone,
}: {
  signedIn: boolean;
  config?: AppConfig;
  onDone: () => void;
}) {
  const [sys, setSys] = useState<SystemInfo | null>(null);
  const { running, version, recheck } = useOllamaStatus();
  const [models, setModels] = useState<Record<string, ModelStatus>>({});
  const [pulling, setPulling] = useState(false);
  const [modelsReady, setModelsReady] = useState(false);

  useEffect(() => {
    void systemInfo().then(setSys);
  }, []);

  const wanted = sys ? requiredModels(config, sys.totalMemoryBytes) : [];

  const pull = async () => {
    setPulling(true);
    const ok = await ensureModels(ollama(), wanted, (s) =>
      setModels((m) => ({ ...m, [s.model]: s })),
    );
    setModelsReady(ok);
    setPulling(false);
  };

  // Auto-start the pull once Ollama is up AND the user is signed in. Model names come from
  // the remote app_config table, which is only readable after sign-in; pulling earlier
  // would download the built-in defaults instead of what the execs configured.
  useEffect(() => {
    if (
      running &&
      sys &&
      signedIn &&
      !pulling &&
      !modelsReady &&
      Object.keys(models).length === 0
    ) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      void pull();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, sys, signedIn, config]);

  const ramGb = sys ? sys.totalMemoryBytes / 1024 ** 3 : 0;
  const allDone = Boolean(running && modelsReady && signedIn);

  return (
    <div className="mx-auto max-w-2xl space-y-4 p-8">
      <div>
        <h1 className="text-2xl font-bold text-cube-navy">Welcome to CUBE Desktop AI</h1>
        <p className="mt-1 text-sm text-slate-600">
          The AI model runs on this laptop, so your prompts and client documents are never sent to
          an AI company. A few one-time steps:
        </p>
      </div>

      <Step n={1} title="Check this computer" done={!!sys}>
        {sys ? (
          <p className="text-sm text-slate-700">
            {sys.os} · {sys.arch} · {ramGb.toFixed(0)} GB RAM → we’ll use{' '}
            <b>{pickChatModel(config, sys.totalMemoryBytes)}</b>
            {ramGb + 0.5 < config.smallModelMaxRamGb &&
              ' (the smaller model, because this machine has under 16 GB of RAM)'}
            .
          </p>
        ) : (
          <Spinner label="Checking…" />
        )}
      </Step>

      <Step n={2} title="Ollama (runs the model locally)" done={!!running}>
        {running === undefined && <Spinner label="Looking for Ollama…" />}
        {running === false && (
          <div className="space-y-2 text-sm">
            <p>
              Ollama isn’t running. Install it (free), open it, then come back. This screen updates
              by itself.
            </p>
            <div className="flex gap-2">
              <Button
                variant="primary"
                onClick={() =>
                  isTauri() ? openUrl(OLLAMA_DOWNLOAD) : window.open(OLLAMA_DOWNLOAD)
                }
              >
                Download Ollama
              </Button>
              <Button onClick={() => void recheck()}>Check again</Button>
            </div>
          </div>
        )}
        {running && <p className="text-sm text-slate-700">Ollama {version} is running.</p>}
      </Step>

      <Step n={3} title="Sign in with your CUBE Google account" done={signedIn}>
        {signedIn ? <p className="text-sm text-slate-700">Signed in.</p> : <SignIn />}
      </Step>

      <Step n={4} title="Download models" done={modelsReady}>
        {!running && <p className="text-sm text-slate-500">Waiting for Ollama.</p>}
        {running && !signedIn && (
          <p className="text-sm text-slate-500">
            Sign in first so we download the models your org has configured.
          </p>
        )}
        {running && signedIn && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500">
              About 5–6 GB the first time. You can keep this window open and do something else.
            </p>
            {wanted.map((m) => {
              const s = models[m];
              return (
                <div key={m} className="space-y-1">
                  <div className="flex justify-between text-sm">
                    <span className="font-mono">{m}</span>
                    <span className="text-slate-500">
                      {s?.state === 'present' || s?.state === 'done'
                        ? 'Ready'
                        : s?.state === 'error'
                          ? 'Failed'
                          : (s?.progress?.status ?? 'Waiting')}
                    </span>
                  </div>
                  {s?.state === 'pulling' && (
                    <ProgressBar fraction={s.progress?.fraction ?? null} />
                  )}
                  {s?.state === 'error' && <ErrorNote>{s.error}</ErrorNote>}
                </div>
              );
            })}
            {!pulling && !modelsReady && Object.keys(models).length > 0 && (
              <Button onClick={() => void pull()}>Retry download</Button>
            )}
          </div>
        )}
      </Step>

      <div className="flex justify-end">
        <Button
          variant="primary"
          disabled={!allDone}
          onClick={() => {
            setupFlag.set();
            onDone();
          }}
        >
          Start using CUBE AI
        </Button>
      </div>
    </div>
  );
}
