import { useState } from 'react';
import { openUrl } from '@tauri-apps/plugin-opener';
import { LogIn, ShieldCheck } from 'lucide-react';
import { ErrorState } from '@/components/ErrorState';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { driveTokens, googleClient, signInWithGoogleInteractive } from '@/lib/auth/google';
import { isTauri } from '@/lib/http';
import { oauthLoopback } from '@/lib/native';
import { supabase, supabaseConfigured } from '@/lib/supabase';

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
    <div className="space-y-3">
      {!supabaseConfigured && (
        <ErrorState
          title="Supabase isn’t configured"
          description="Copy .env.example to .env and fill it in (see SETUP.md)."
        />
      )}
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        disabled={busy}
        onClick={() => run(signInWithGoogle)}
      >
        <LogIn /> {busy ? 'Waiting for Google in your browser…' : 'Sign in with Google'}
      </Button>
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
      {error && <ErrorState title="Sign-in didn’t work" description={error} />}
    </div>
  );
}
