import { useEffect, useState } from 'react';
import { driveTokens } from '@/lib/auth/google';
import { textCache } from '@/lib/native';
import { useSession } from '@/lib/session';
import { Button, ErrorNote, ProgressBar } from '@/lib/ui';
import { APP_VERSION } from '@/lib/version';
import { clearFolderTreeCache } from '../03-drive-search/driveSearch';
import { signInWithGoogle } from './SignIn';
import { checkForUpdate, type UpdateInfo } from './updater';
import { useOllamaStatus } from './useOllamaStatus';

export function SettingsPage({ chatModel }: { chatModel: string }) {
  const { config, configSource, profile, signOut } = useSession();
  const { running, version } = useOllamaStatus();
  const [update, setUpdate] = useState<UpdateInfo | null | undefined>(undefined);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState<number | null | false>(false);
  const [msg, setMsg] = useState<string | null>(null);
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

  const row = (label: string, value: React.ReactNode) => (
    <div className="flex justify-between border-b border-slate-100 py-2 text-sm">
      <span className="text-slate-500">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-8">
      <h1 className="text-xl font-semibold">Settings</h1>

      <section>
        <h2 className="mb-1 font-medium">App</h2>
        {row('Version', APP_VERSION)}
        {row('Signed in as', profile?.email ?? '—')}
        <div className="mt-3 flex items-center gap-2">
          <Button onClick={() => void check()} disabled={checking}>
            {checking ? 'Checking…' : 'Check for updates'}
          </Button>
          {update === null && <span className="text-sm text-slate-500">You’re up to date.</span>}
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
              Install {update.version} and restart
            </Button>
          )}
        </div>
        {installing !== false && (
          <div className="mt-2">
            <ProgressBar fraction={installing} />
          </div>
        )}
      </section>

      <section>
        <h2 className="mb-1 font-medium">Models (local)</h2>
        {row(
          'Ollama',
          running === undefined ? 'Checking…' : running ? `Running (${version})` : 'Not running',
        )}
        {row('Chat model', <span className="font-mono">{chatModel}</span>)}
        {row('Embedding model', <span className="font-mono">{config.embedModel}</span>)}
        {row(
          'Config source',
          configSource === 'remote'
            ? 'Supabase (live)'
            : configSource === 'cached'
              ? 'Last saved copy (offline)'
              : 'Built-in defaults',
        )}
        <p className="mt-2 text-xs text-slate-500">
          Execs change models for everyone in the app_config table. New models download in the
          background on next launch.
        </p>
      </section>

      <section>
        <h2 className="mb-1 font-medium">Google Drive</h2>
        {row(
          'Connection',
          driveConnected == null ? '…' : driveConnected ? 'Connected (read-only)' : 'Not connected',
        )}
        <div className="mt-3 flex gap-2">
          <Button
            onClick={() =>
              void signInWithGoogle()
                .then(() => {
                  setDriveConnected(true);
                  setMsg('Google Drive reconnected.');
                })
                .catch((e) => setErr(String(e instanceof Error ? e.message : e)))
            }
          >
            Reconnect Google
          </Button>
          <Button
            onClick={() =>
              void textCache.clear().then(() => {
                clearFolderTreeCache();
                setMsg('Cleared the local Drive text cache.');
              })
            }
          >
            Clear Drive cache
          </Button>
        </div>
      </section>

      <section>
        <Button variant="danger" onClick={() => void signOut()}>
          Sign out
        </Button>
      </section>

      {msg && <div className="rounded-md bg-green-50 p-3 text-sm text-green-800">{msg}</div>}
      {err && <ErrorNote>{err}</ErrorNote>}
    </div>
  );
}
