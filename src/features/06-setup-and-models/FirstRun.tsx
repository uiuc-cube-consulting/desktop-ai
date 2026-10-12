// First-run setup: system check -> Ollama -> sign in -> models.
import { openUrl } from '@tauri-apps/plugin-opener';
import { Check, Download, HardDrive, Lock, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { Logo } from '@/components/Logo';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Spinner } from '@/components/ui/spinner';
import { DEFAULT_CONFIG, requiredModels, pickChatModel, type AppConfig } from '@/lib/config';
import { isTauri } from '@/lib/http';
import { systemInfo, type SystemInfo } from '@/lib/native';
import { ollama } from '@/lib/ollama';
import { cn } from '@/lib/utils';
import { ensureModels, setupFlag, type ModelStatus } from './modelManager';
import { SignIn } from './SignIn';
import { useOllamaStatus } from './useOllamaStatus';

const OLLAMA_DOWNLOAD = 'https://ollama.com/download';

type StepState = 'done' | 'active' | 'pending';

function Step({
  n,
  title,
  summary,
  state,
  last = false,
  children,
}: {
  n: number;
  title: string;
  /** One line shown under the title (e.g. what was found). */
  summary?: React.ReactNode;
  state: StepState;
  last?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className="relative flex gap-4" aria-current={state === 'active' ? 'step' : undefined}>
      {!last && (
        <span
          aria-hidden
          className={cn(
            'absolute top-8 bottom-0 left-[13px] w-px',
            state === 'done' ? 'bg-success/40' : 'bg-border',
          )}
        />
      )}
      <span
        className={cn(
          'relative z-10 flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold',
          state === 'done' && 'border-success bg-success text-background',
          state === 'active' && 'border-gold bg-gold-tint text-fg ring-4 ring-gold/20',
          state === 'pending' && 'border-border-strong bg-surface text-muted',
        )}
      >
        {state === 'done' ? <Check className="size-4" aria-label="Done" /> : n}
      </span>
      <div className={cn('min-w-0 flex-1 pt-0.5', !last && 'pb-6')}>
        <h2 className={cn('text-sm font-semibold', state === 'pending' && 'text-muted')}>
          {title}
        </h2>
        {summary && <div className="mt-0.5 text-ui text-muted">{summary}</div>}
        {children && state !== 'pending' && <div className="mt-3">{children}</div>}
      </div>
    </li>
  );
}

function modelLabel(s: ModelStatus | undefined): string {
  if (s?.state === 'present' || s?.state === 'done') return 'Ready';
  if (s?.state === 'error') return 'Failed';
  if (s?.state === 'pulling' && s.progress?.fraction != null)
    return `${Math.round(s.progress.fraction * 100)}%`;
  return s?.progress?.status ?? 'Waiting';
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
  const done = [!!sys, !!running, signedIn, modelsReady];
  const firstOpen = done.indexOf(false);
  const stateOf = (i: number): StepState =>
    done[i] ? 'done' : i === firstOpen ? 'active' : 'pending';

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-subtle">
      <div className="px-6 py-4">
        <Logo />
      </div>
      <div className="flex flex-1 items-start justify-center px-6 pb-12">
        <div className="w-full max-w-xl rounded-xl border border-border bg-surface p-8 shadow-pop">
          <h1 className="text-2xl font-bold tracking-tight">Set up CUBE Desktop AI</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            The AI model runs on this laptop, so your questions and client documents are never sent
            to an AI company. A few one-time steps, mostly waiting for a download.
          </p>

          <ol className="mt-8">
            <Step
              n={1}
              title="Check this computer"
              state={stateOf(0)}
              summary={
                sys ? (
                  <>
                    {sys.os} · {sys.arch} · {ramGb.toFixed(0)} GB memory. We’ll use{' '}
                    <span className="font-mono text-xs text-fg">
                      {pickChatModel(config, sys.totalMemoryBytes)}
                    </span>
                    {ramGb + 0.5 < config.smallModelMaxRamGb &&
                      ', the smaller model, because this machine has under 16 GB of memory'}
                    .
                  </>
                ) : (
                  <Spinner label="Checking…" />
                )
              }
            />

            <Step
              n={2}
              title="Ollama runs the model locally"
              state={stateOf(1)}
              summary={
                running === undefined ? (
                  <Spinner label="Looking for Ollama…" />
                ) : running ? (
                  `Ollama ${version} is running.`
                ) : (
                  'Ollama is a free app that runs AI models on your own computer.'
                )
              }
            >
              {running === false && (
                <div className="space-y-3">
                  <ErrorState
                    tone="warning"
                    title="Ollama isn’t running"
                    description="Install it (free), open it, then come back. This screen updates by itself."
                  />
                  <div className="flex gap-2">
                    <Button
                      variant="primary"
                      onClick={() =>
                        isTauri() ? openUrl(OLLAMA_DOWNLOAD) : window.open(OLLAMA_DOWNLOAD)
                      }
                    >
                      <Download /> Download Ollama
                    </Button>
                    <Button onClick={() => void recheck()}>
                      <RefreshCw /> Check again
                    </Button>
                  </div>
                </div>
              )}
            </Step>

            <Step
              n={3}
              title="Sign in with your CUBE Google account"
              state={stateOf(2)}
              summary={signedIn ? 'Signed in.' : 'So the app knows which projects you’re on.'}
            >
              {!signedIn && <SignIn />}
            </Step>

            <Step
              n={4}
              title="Download the AI model"
              state={stateOf(3)}
              last
              summary={
                modelsReady
                  ? 'Models are ready.'
                  : !running
                    ? 'Waiting for Ollama.'
                    : !signedIn
                      ? 'After you sign in, so we download the model your org has chosen.'
                      : undefined
              }
            >
              {running && signedIn && !modelsReady && (
                <div className="space-y-4">
                  <div className="flex gap-3 rounded-lg border border-border bg-subtle/60 p-3 text-ui leading-relaxed">
                    <HardDrive className="mt-0.5 size-4 shrink-0 text-gold-deep" aria-hidden />
                    <p>
                      <strong className="font-semibold">Why a download?</strong> Instead of sending
                      your questions to a company’s servers, the model lives on this laptop. It’s
                      about 5–6 GB, once. Keep this window open and do something else meanwhile.
                    </p>
                  </div>
                  {wanted.map((m) => {
                    const s = models[m];
                    return (
                      <div key={m} className="space-y-1.5">
                        <div className="flex justify-between text-ui">
                          <span className="font-mono text-xs">{m}</span>
                          <span
                            className={cn(
                              'text-xs',
                              s?.state === 'error' ? 'text-danger' : 'text-muted',
                              (s?.state === 'present' || s?.state === 'done') && 'text-success',
                            )}
                          >
                            {modelLabel(s)}
                          </span>
                        </div>
                        {s?.state === 'pulling' && (
                          <Progress value={s.progress?.fraction ?? null} />
                        )}
                        {s?.state === 'error' && (
                          <ErrorState title="Download failed" description={s.error} />
                        )}
                      </div>
                    );
                  })}
                  {!pulling && Object.keys(models).length > 0 && (
                    <Button onClick={() => void pull()}>
                      <RefreshCw /> Retry download
                    </Button>
                  )}
                </div>
              )}
            </Step>
          </ol>

          <div className="mt-8 flex items-center justify-between gap-4 border-t border-border pt-5">
            <span className="flex items-center gap-1.5 text-xs text-muted">
              <Lock className="size-3.5" aria-hidden /> Nothing you type leaves this laptop for an
              AI company.
            </span>
            <Button
              variant={allDone ? 'primary' : 'secondary'}
              size="lg"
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
      </div>
    </div>
  );
}
