import { useState } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { driveTokens, googleClient, signInWithGoogleInteractive } from '@/lib/auth/google';
import { isTauri } from '@/lib/http';
import { oauthLoopback } from '@/lib/native';
import { supabase, supabaseConfigured } from '@/lib/supabase';
import { Button, ErrorNote } from '@/lib/ui';

/** Google sign-in (desktop PKCE + loopback) -> Supabase signInWithIdToken. */
export async function signInWithGoogle(): Promise<void> {
  if (!googleClient.clientId) throw new Error('VITE_GOOGLE_CLIENT_ID is not set. See SETUP.md.');
  if (!isTauri())
    throw new Error('Google sign-in only works inside the desktop app (npm run tauri dev).');
  const { tokens, rawNonce } = await signInWithGoogleInteractive({
    client: googleClient,
    loopback: oauthLoopback,
    openUrl: (u) => openUrl(u),
  });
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
  await driveTokens.save(tokens);
}

export function SignIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState('c1.acme@cube.test');
  const [password, setPassword] = useState('password123');
  const devLogin = import.meta.env.VITE_ENABLE_DEV_LOGIN === 'true';

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4">
      {!supabaseConfigured && (
        <ErrorNote>
          Supabase isn’t configured. Copy .env.example to .env and fill it in (see SETUP.md).
        </ErrorNote>
      )}
      <Button
        variant="primary"
        className="w-full py-2"
        disabled={busy}
        onClick={() => run(signInWithGoogle)}
      >
        {busy ? 'Waiting for Google in your browser…' : 'Sign in with Google'}
      </Button>
      <p className="text-xs text-slate-500">
        Opens your browser. We ask for read-only Google Drive access so the assistant can search
        your project’s folder with your own permissions. Your files are read on this laptop only.
      </p>
      {devLogin && (
        <form
          className="space-y-2 rounded-md border border-dashed border-slate-300 p-3"
          onSubmit={(e) => {
            e.preventDefault();
            void run(async () => {
              const { error } = await supabase.auth.signInWithPassword({ email, password });
              if (error) throw error;
            });
          }}
        >
          <div className="text-xs font-semibold text-slate-500">
            Dev email login (local Supabase seed users only)
          </div>
          <input
            className="w-full rounded border px-2 py-1 text-sm"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            className="w-full rounded border px-2 py-1 text-sm"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <Button type="submit" disabled={busy}>
            Sign in
          </Button>
        </form>
      )}
      {error && <ErrorNote>{error}</ErrorNote>}
    </div>
  );
}
