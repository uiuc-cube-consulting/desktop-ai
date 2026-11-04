// Which backend this build talks to: local (supabase start), staging or production.
// See SETUP.md, "Environments".

export type AppEnv = 'local' | 'staging' | 'production';

/** True for a Supabase running on this machine (`supabase start`). */
export function isLocalUrl(url: string | undefined): boolean {
  if (!url) return false;
  try {
    const host = new URL(url).hostname;
    return host === '127.0.0.1' || host === 'localhost' || host === '[::1]';
  } catch {
    return false;
  }
}

/** `VITE_APP_ENV` if set, otherwise inferred from the Supabase URL. */
export function appEnv(env: { VITE_APP_ENV?: string; VITE_SUPABASE_URL?: string }): AppEnv {
  const v = env.VITE_APP_ENV;
  if (v === 'local' || v === 'staging' || v === 'production') return v;
  return isLocalUrl(env.VITE_SUPABASE_URL) || !env.VITE_SUPABASE_URL ? 'local' : 'production';
}

/**
 * The email/password form for seeded users. Only in development builds (`npm run dev` /
 * `npm run tauri dev`) against a local Supabase, whatever the env files say: a release build
 * (`npm run tauri build`, CI) never shows it, even if `.env.local` sets the flag, and hosted
 * projects have email sign-in turned off anyway.
 */
export function devLoginEnabled(env: {
  DEV?: boolean;
  VITE_ENABLE_DEV_LOGIN?: string;
  VITE_SUPABASE_URL?: string;
}): boolean {
  return (
    env.DEV === true && env.VITE_ENABLE_DEV_LOGIN === 'true' && isLocalUrl(env.VITE_SUPABASE_URL)
  );
}

export const APP_ENV: AppEnv = appEnv(import.meta.env);
