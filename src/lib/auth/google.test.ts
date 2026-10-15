import { describe, expect, it } from 'vitest';
import { fakeFetch, jsonResponse } from '@/test/fakes';
import {
  buildAuthUrl,
  DRIVE_SCOPE,
  DriveTokenManager,
  exchangeCode,
  GoogleAuthExpiredError,
  grantsDrive,
  parseCallback,
  SignInCancelledError,
  signInWithGoogleInteractive,
} from './google';
import { codeChallenge } from './pkce';

const client = { clientId: 'cid', clientSecret: 'not-really-secret' };

function memStore(initial: Record<string, string> = {}) {
  const m = new Map(Object.entries(initial));
  return {
    get: async (k: string) => m.get(k) ?? null,
    set: async (k: string, v: string) => void m.set(k, v),
    remove: async (k: string) => void m.delete(k),
    m,
  };
}

describe('Google OAuth helpers', () => {
  it('builds a PKCE auth URL with Drive scope and offline access', () => {
    const u = new URL(
      buildAuthUrl({
        client,
        redirectUri: 'http://127.0.0.1:53682/callback',
        challenge: 'ch',
        state: 'st',
        hashedNonce: 'hn',
      }),
    );
    expect(u.searchParams.get('code_challenge_method')).toBe('S256');
    expect(u.searchParams.get('scope')).toContain('https://www.googleapis.com/auth/drive.readonly');
    expect(u.searchParams.get('access_type')).toBe('offline');
    expect(u.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:53682/callback');
  });

  it('computes the RFC 7636 S256 challenge', async () => {
    // Test vector from RFC 7636 Appendix B.
    expect(await codeChallenge('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe(
      'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM',
    );
  });

  it('rejects a callback with the wrong state', () => {
    expect(() =>
      parseCallback(new URL('http://127.0.0.1/callback?code=c&state=evil'), 'st'),
    ).toThrow(/state/);
    expect(parseCallback(new URL('http://127.0.0.1/callback?code=c&state=st'), 'st')).toBe('c');
    expect(() =>
      parseCallback(new URL('http://127.0.0.1/callback?error=access_denied'), 'st'),
    ).toThrow(/cancelled/);
  });
});

describe('DriveTokenManager', () => {
  it('refreshes once for concurrent callers and caches until expiry', async () => {
    let now = 1_000_000;
    const f = fakeFetch({
      'oauth2.googleapis.com/token': () => jsonResponse({ access_token: 'a1', expires_in: 3600 }),
    });
    const mgr = new DriveTokenManager(
      client,
      f,
      memStore({ 'google:refresh_token': 'r' }),
      () => now,
    );
    const [t1, t2] = await Promise.all([mgr.getAccessToken(), mgr.getAccessToken()]);
    expect([t1, t2]).toEqual(['a1', 'a1']);
    expect(f.calls).toHaveLength(1);
    now += 3600 * 1000;
    await mgr.getAccessToken();
    expect(f.calls).toHaveLength(2);
  });

  it('on invalid_grant clears the refresh token and asks to reconnect', async () => {
    const store = memStore({ 'google:refresh_token': 'r' });
    const f = fakeFetch({ token: () => jsonResponse({ error: 'invalid_grant' }, 400) });
    const mgr = new DriveTokenManager(client, f, store);
    await expect(mgr.getAccessToken()).rejects.toBeInstanceOf(GoogleAuthExpiredError);
    expect(store.m.has('google:refresh_token')).toBe(false);
  });

  it('without a refresh token, asks to connect (no network call)', async () => {
    const f = fakeFetch({});
    await expect(
      new DriveTokenManager(client, f, memStore()).getAccessToken(),
    ).rejects.toBeInstanceOf(GoogleAuthExpiredError);
    expect(f.calls).toHaveLength(0);
  });
});

describe('granted scopes', () => {
  const exchange = (scope?: string) =>
    exchangeCode({
      client,
      code: 'c',
      verifier: 'v',
      redirectUri: 'http://127.0.0.1:53682/callback',
      fetchFn: fakeFetch({
        token: () => jsonResponse({ access_token: 'a', expires_in: 3600, id_token: 'i', scope }),
      }),
    });

  it('keeps the scopes Google says were granted', async () => {
    const t = await exchange(`openid ${DRIVE_SCOPE} email`);
    expect(t.scopes).toEqual(['openid', DRIVE_SCOPE, 'email']);
    expect(grantsDrive(t)).toBe(true);
  });

  it('notices when the user unticked Drive on the consent screen', async () => {
    const t = await exchange('openid https://www.googleapis.com/auth/userinfo.email');
    expect(grantsDrive(t)).toBe(false);
  });

  it('treats an unknown scope list as granted (the Drive client still catches a 403)', async () => {
    expect(grantsDrive(await exchange(undefined))).toBe(true);
  });
});

describe('signInWithGoogleInteractive', () => {
  it('stops waiting for the browser when cancelled, without exchanging a code', async () => {
    const f = fakeFetch({});
    const ctrl = new AbortController();
    const opened: string[] = [];
    const pending = signInWithGoogleInteractive({
      client,
      // The browser never comes back (e.g. Google showed "Access blocked").
      loopback: async (onPort) => {
        await onPort(53682);
        return new Promise<URL>(() => {});
      },
      openUrl: async (u) => void opened.push(u),
      fetchFn: f,
      signal: ctrl.signal,
    });
    await Promise.resolve();
    ctrl.abort();
    await expect(pending).rejects.toBeInstanceOf(SignInCancelledError);
    expect(opened).toHaveLength(1);
    expect(f.calls).toHaveLength(0);
  });
});
