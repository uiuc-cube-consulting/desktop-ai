import { useRef, useState } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { LogIn, ShieldCheck } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import {
  driveTokens,
  googleClient,
  grantsDrive,
  SignInCancelledError,
  signInWithGoogleInteractive,
} from '@/lib/auth/google';
import { devLoginEnabled, isLocalUrl } from '@/lib/env';
import { describeSignInError } from '@/lib/format';
import { isTauri } from '@/lib/http';
import { oauthLoopback } from '@/lib/native';
import { supabase, supabaseConfigured } from '@/lib/supabase';

/** Shown when someone signs in but unticks Drive on Google's consent screen. */
export const DRIVE_NOT_GRANTED =
  'Signed in, but Google Drive access wasn’t allowed, so answers can’t use your project’s Drive files. To fix it, use Settings → Reconnect Google and tick “See and download all your Google Drive files”.';

/**
 * Google sign-in (desktop PKCE + loopback) -> Supabase signInWithIdToken.
 * Resolves with whether Drive was granted; Google lets people untick it.
 */
export async function signInWithGoogle(signal?: AbortSignal): Promise<{ driveGranted: boolean }> {
  if (!googleClient.clientId) throw new Error('VITE_GOOGLE_CLIENT_ID is not set. See SETUP.md.');
  if (!isTauri())
    throw new Error('Google sign-in only works inside the desktop app (npm run tauri dev).');
  const { tokens, rawNonce } = await signInWithGoogleInteractive({
    client: googleClient,
    loopback: oauthLoopback,
    openUrl: (u) => openUrl(u),
    signal,
  });
  if (signal?.aborted) throw new SignInCancelledError();
  const { error } = await supabase.auth.signInWithIdToken({
    provider: 'google',
    token: tokens.idToken!,
    access_token: tokens.accessToken,
    nonce: rawNonce,
  });
  if (error) {
    throw new Error(
      /allowlist|not allowed|403/i.test(error.message)
        ? 'This Google account is not on the CUBE allowlist. Ask an exec to add your email.'
        : error.message,
    );
  }
  // A token without Drive scope can't search Drive; keep any earlier working token instead.
  const driveGranted = grantsDrive(tokens);
  if (driveGranted) await driveTokens.save(tokens);
  return { driveGranted };
}

export function SignIn() {
  const [busy, setBusy] = useState(false);
  const [waitingForGoogle, setWaitingForGoogle] = useState(false);
  const abort = useRef<AbortController | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('c1.acme@cube.test');
  const [password, setPassword] = useState('password123');
  const devLogin = devLoginEnabled(import.meta.env);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      if (!(e instanceof SignInCancelledError))
        setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setWaitingForGoogle(false);
    }
  };

  const google = () =>
    run(async () => {
      abort.current = new AbortController();
      setWaitingForGoogle(true);
      const { driveGranted } = await signInWithGoogle(abort.current.signal);
      if (!driveGranted) toast.warning(DRIVE_NOT_GRANTED, { duration: 20_000 });
    });

  return (
    <div className="space-y-3">
      {!supabaseConfigured && (
        <ErrorState
          title="Supabase isn’t configured"
          description="Copy .env.example to .env.local and fill it in (see the README, “Configure”)."
        />
      )}
      <Button variant="primary" size="lg" className="w-full" disabled={busy} onClick={google}>
        <LogIn /> {waitingForGoogle ? 'Waiting for Google in your browser…' : 'Sign in with Google'}
      </Button>
      {waitingForGoogle && (
        <div className="space-y-2 rounded-lg border border-border bg-subtle p-3 text-xs leading-relaxed text-muted">
          <p>
            Finish signing in in the browser window that opened, then come back here. Google may say
            the app isn’t verified: CUBE’s app is internal, so choose{' '}
            <strong className="text-fg">Continue</strong>.
          </p>
          <p>
            Google says <strong className="text-fg">“Access blocked”</strong>? Your Google account
            isn’t on CUBE’s tester list yet. Ask an exec to add it, then try again.
          </p>
          <Button size="sm" variant="ghost" onClick={() => abort.current?.abort()}>
            Cancel
          </Button>
        </div>
      )}
      <p className="flex gap-2 text-xs leading-relaxed text-muted">
        <ShieldCheck className="mt-px size-3.5 shrink-0 text-success" aria-hidden />
        <span>
          Opens your browser. We ask for <strong className="text-fg">read-only</strong> Google Drive
          access so the assistant can search your project’s folder with your own permissions. Files
          are read on this laptop only.
        </span>
      </p>
      {devLogin && (
        <form
          className="space-y-2 rounded-lg border border-dashed border-border-strong p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const { error } = await supabase.auth.signInWithPassword({ email, password });
              if (error) throw error;
            });
          }}
        >
          <div className="text-xs font-semibold text-muted">
            Developer sign-in (local Supabase seed users only)
          </div>
          <Input aria-label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Input
            aria-label="Password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" size="sm" disabled={busy}>
            Sign in
          </Button>
        </form>
      )}
      {error && (
        <ErrorState
          {...describeSignInError(error, { local: isLocalUrl(import.meta.env.VITE_SUPABASE_URL) })}
        />
      )}
    </div>
  );
}
