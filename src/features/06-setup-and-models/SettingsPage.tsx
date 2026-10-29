import { openUrl } from '@tauri-apps/plugin-opener';
import { Compass, Download, LogOut, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { ErrorState } from '@/components/ErrorState';
import { PageHeader } from '@/components/PageHeader';
import { PRIVACY_SUMMARY, StatusPill } from '@/components/StatusPill';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from '@/components/ui/sonner';
import { driveTokens } from '@/lib/auth/google';
import { APP_ENV } from '@/lib/env';
import { initials } from '@/lib/format';
import { isTauri } from '@/lib/http';
import { textCache } from '@/lib/native';
import { useSession } from '@/lib/session';
import { APP_VERSION } from '@/lib/version';
import { CubeMark } from '@/components/Logo';
import { clearFolderTreeCache } from '../03-drive-search/driveSearch';
import { DRIVE_NOT_GRANTED, signInWithGoogle } from './SignIn';
import { checkForUpdate, type UpdateInfo } from './updater';
import { useOllamaStatus } from './useOllamaStatus';

const OLLAMA_DOWNLOAD = 'https://ollama.com/download';

function Section({
  title,
  description,
  children,
  footer,
}: {
  title: string;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-surface">
      <div className="px-5 pt-4 pb-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && <p className="mt-0.5 text-ui text-muted">{description}</p>}
      </div>
      <dl className="px-5">{children}</dl>
      {footer && (
        <div className="flex flex-wrap items-center gap-2 border-t border-border px-5 py-3">
          {footer}
        </div>
      )}
    </section>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 border-t border-border py-2.5 first:border-t-0">
      <dt className="text-ui text-muted">{label}</dt>
      <dd className="min-w-0 truncate text-right text-ui">{children}</dd>
    </div>
  );
}

export function SettingsPage({
  chatModel,
  onShowTour,
}: {
  chatModel: string;
  /** Re-opens the first-run tour (#18). Not offered on the "please update" screen. */
  onShowTour?: () => void;
}) {
  const { config, configSource, profile, access, signOut } = useSession();
  const { running, version, recheck } = useOllamaStatus();
  const [update, setUpdate] = useState<UpdateInfo | null | undefined>(undefined);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState<number | null | false>(false);
  const [err, setErr] = useState<string | null>(null);
  const [driveConnected, setDriveConnected] = useState<boolean | null>(null);

  useEffect(() => {
    void driveTokens.hasRefreshToken().then(setDriveConnected);
  }, []);

  const check = async () => {
    setChecking(true);
    setErr(null);
    try {
      setUpdate(await checkForUpdate());
    } catch (e) {
      setErr(`Update check failed: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setChecking(false);
    }
  };

  const name = profile?.full_name || profile?.email || '—';

  return (
    <div className="h-full overflow-y-auto">
      <PageHeader title="Settings" description="Your account, the local AI model and updates." />
      <div className="mx-auto max-w-2xl space-y-4 px-6 py-6">
        {err && <ErrorState title="Something didn’t work" description={err} />}

        <Section
          title="Account"
          footer={
            <Button onClick={() => void signOut()}>
              <LogOut /> Sign out
            </Button>
          }
        >
          <div className="flex items-center gap-3 py-3">
            <Avatar className="size-9">
              <AvatarFallback className="bg-fg text-xs font-semibold text-background">
                {initials(name)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">{name}</div>
              <div className="truncate text-xs text-muted">{profile?.email}</div>
            </div>
            {access.isExec ? (
              <Badge variant="gold">Exec</Badge>
            ) : access.isLead ? (
              <Badge variant="brand">Project lead</Badge>
            ) : (
              <Badge>Consultant</Badge>
            )}
          </div>
        </Section>

        <Section
          title="Local AI"
          description={PRIVACY_SUMMARY}
          footer={
            running === false ? (
              <>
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
                <span className="text-xs text-muted">
                  Already installed? Open the Ollama app, then check again.
                </span>
              </>
            ) : undefined
          }
        >
          <Row label="Status">
            <StatusPill
              state={running === undefined ? 'checking' : running ? 'ok' : 'down'}
              model={chatModel}
            />
          </Row>
          <Row label="Ollama">
            {running === undefined ? 'Checking…' : running ? version : 'Not running'}
          </Row>
          <Row label="Chat model">
            <span className="font-mono text-xs">{chatModel}</span>
          </Row>
          <Row label="Embedding model">
            <span className="font-mono text-xs">{config.embedModel}</span>
          </Row>
          <Row label="Model settings from">
            {configSource === 'remote'
              ? 'CUBE’s database (live)'
              : configSource === 'cached'
                ? 'Last saved copy (offline)'
                : 'Built-in defaults'}
          </Row>
          <p className="pt-1 pb-3 text-xs text-muted">
            Execs choose the models for everyone. New models download in the background on next
            launch.
          </p>
        </Section>

        <Section
          title="Google Drive"
          description="Read-only access, with your own Drive permissions. File text is cached on this laptop only."
          footer={
            <>
              <Button
                onClick={() =>
                  void signInWithGoogle()
                    .then(({ driveGranted }) => {
                      if (!driveGranted) {
                        toast.warning(DRIVE_NOT_GRANTED, { duration: 20_000 });
                        return;
                      }
                      setDriveConnected(true);
                      toast.success('Google Drive reconnected');
                    })
                    .catch((e) => setErr(String(e instanceof Error ? e.message : e)))
                }
              >
                <RefreshCw /> Reconnect Google
              </Button>
              <Button
                variant="ghost"
                onClick={() =>
                  void textCache.clear().then(() => {
                    clearFolderTreeCache();
                    toast.success('Cleared the local Drive text cache');
                  })
                }
              >
                <Trash2 /> Clear Drive cache
              </Button>
            </>
          }
        >
          <Row label="Connection">
            {driveConnected == null ? (
              '…'
            ) : driveConnected ? (
              <Badge variant="success">Connected · read only</Badge>
            ) : (
              <Badge variant="outline">Not connected</Badge>
            )}
          </Row>
        </Section>

        <Section
          title="App"
          footer={
            <>
              <Button onClick={() => void check()} disabled={checking}>
                <RefreshCw className={checking ? 'animate-spin' : undefined} />
                {checking ? 'Checking…' : 'Check for updates'}
              </Button>
              {update === null && <span className="text-ui text-muted">You’re up to date.</span>}
              {update && installing === false && (
                <Button
                  variant="primary"
                  onClick={() => {
                    setInstalling(null);
                    void update.install(setInstalling).catch((e) => {
                      setInstalling(false);
                      setErr(String(e));
                    });
                  }}
                >
                  <Download /> Install {update.version} and restart
                </Button>
              )}
              {installing !== false && <Progress value={installing} className="mt-1" />}
              {onShowTour && (
                <Button variant="ghost" className="ml-auto" onClick={onShowTour}>
                  <Compass /> Show the tour
                </Button>
              )}
            </>
          }
        >
          <Row label="Version">
            <span className="inline-flex items-center gap-1.5">
              <CubeMark className="size-3.5" />
              CUBE Desktop AI {APP_VERSION}
            </span>
          </Row>
          {APP_ENV !== 'production' && (
            <Row label="Environment">
              <Badge variant="outline">{APP_ENV === 'staging' ? 'Staging' : 'Local'}</Badge>
            </Row>
          )}
        </Section>
      </div>
    </div>
  );
}
