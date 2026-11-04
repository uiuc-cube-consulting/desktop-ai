import { describe, expect, it } from 'vitest';
import { appEnv, devLoginEnabled, isLocalUrl } from './env';

describe('isLocalUrl', () => {
  it('recognises supabase start', () => {
    expect(isLocalUrl('http://127.0.0.1:54321')).toBe(true);
    expect(isLocalUrl('http://localhost:54321')).toBe(true);
  });
  it('rejects hosted projects and junk', () => {
    expect(isLocalUrl('https://abcdefghijklmnopqrst.supabase.co')).toBe(false);
    expect(isLocalUrl('https://127.0.0.1.evil.example')).toBe(false);
    expect(isLocalUrl('not a url')).toBe(false);
    expect(isLocalUrl(undefined)).toBe(false);
  });
});

describe('devLoginEnabled', () => {
  const local = { VITE_ENABLE_DEV_LOGIN: 'true', VITE_SUPABASE_URL: 'http://127.0.0.1:54321' };
  it('needs a dev build, the flag and a local Supabase', () => {
    expect(devLoginEnabled({ DEV: true, ...local })).toBe(true);
    expect(
      devLoginEnabled({ ...local, DEV: true, VITE_SUPABASE_URL: 'https://x.supabase.co' }),
    ).toBe(false);
    expect(devLoginEnabled({ DEV: true, VITE_SUPABASE_URL: 'http://127.0.0.1:54321' })).toBe(false);
  });
  it('never appears in a release build, even with the flag set in .env.local', () => {
    expect(devLoginEnabled({ DEV: false, ...local })).toBe(false);
    expect(devLoginEnabled(local)).toBe(false);
  });
});

describe('appEnv', () => {
  it('uses VITE_APP_ENV when it is valid', () => {
    expect(appEnv({ VITE_APP_ENV: 'staging', VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBe(
      'staging',
    );
  });
  it('falls back to the Supabase URL', () => {
    expect(appEnv({ VITE_SUPABASE_URL: 'http://127.0.0.1:54321' })).toBe('local');
    expect(appEnv({ VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBe('production');
    expect(appEnv({ VITE_APP_ENV: 'nope', VITE_SUPABASE_URL: 'https://x.supabase.co' })).toBe(
      'production',
    );
  });
});
