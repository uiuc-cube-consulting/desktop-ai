// Google sign-in for a desktop app, done by us (not by Supabase's hosted redirect):
//
//   1. Bind a one-shot loopback listener (Rust: oauth_listen) -> http://127.0.0.1:<port>/callback
//   2. Open Google's consent page in the system browser with PKCE (S256) + state + nonce,
//      asking for openid/email/profile + drive.readonly, access_type=offline.
//   3. Exchange the code for tokens (access, refresh, id_token).
//   4. Hand the id_token to Supabase (signInWithIdToken). Supabase now has a session.
//   5. Keep the Google refresh token in the OS keychain; refresh Drive access tokens ourselves,
//      because Supabase does not refresh provider tokens.
//
// Uses a Google OAuth client of type "Desktop app". Google documents that a desktop client
// secret cannot be kept confidential and is not treated as a secret; PKCE is what protects
// the flow. See docs/DECISIONS.md (2026-10-11, Google sign-in).
import { appFetch, type Fetch } from '../http';
import { secrets } from '../native';
import { codeChallenge, hashNonce, randomString } from './pkce';

export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.readonly';

export const GOOGLE_SCOPES = ['openid', 'email', 'profile', DRIVE_SCOPE];

const AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const TOKEN_URL = 'https://oauth2.googleapis.com/token';
const REFRESH_KEY = 'google:refresh_token';

/** The user closed or cancelled sign-in from the app while the browser was open. */
export class SignInCancelledError extends Error {
  constructor() {
    super('Sign-in was cancelled.');
  }
}

/** Drive access was revoked or the refresh token expired. The UI should offer "Reconnect Google". */
export class GoogleAuthExpiredError extends Error {
  constructor(message = 'Your Google Drive connection expired. Reconnect Google to search Drive.') {
    super(message);
  }
}

export interface GoogleClient {
  clientId: string;
  clientSecret: string;
}

export interface GoogleTokens {
  accessToken: string;
  expiresAt: number; // epoch ms
  refreshToken?: string;
  idToken?: string;
  /** Scopes the user actually granted. Google's consent screen lets people untick Drive. */
  scopes?: string[];
}

/**
 * Whether these tokens can read Drive. Unknown scopes (older responses) count as granted;
 * the Drive client still turns a missing-scope 403 into "Reconnect Google".
 */
export function grantsDrive(tokens: Pick<GoogleTokens, 'scopes'>): boolean {
  return !tokens.scopes || tokens.scopes.includes(DRIVE_SCOPE);
}

export function buildAuthUrl(opts: {
  client: GoogleClient;
  redirectUri: string;
  challenge: string;
  state: string;
  hashedNonce: string;
  loginHint?: string;
}): string {
  const p = new URLSearchParams({
    client_id: opts.client.clientId,
    redirect_uri: opts.redirectUri,
    response_type: 'code',
    scope: GOOGLE_SCOPES.join(' '),
    code_challenge: opts.challenge,
    code_challenge_method: 'S256',
    state: opts.state,
    nonce: opts.hashedNonce,
    access_type: 'offline',
    // Always show consent so Google returns a refresh token (it only does on first consent otherwise).
    prompt: 'consent select_account',
    include_granted_scopes: 'true',
  });
  if (opts.loginHint) p.set('login_hint', opts.loginHint);
  return `${AUTH_URL}?${p.toString()}`;
}

/** Validate the loopback redirect and pull out the code. */
export function parseCallback(url: URL, expectedState: string): string {
  const err = url.searchParams.get('error');
  if (err) throw new Error(err === 'access_denied' ? 'Sign-in was cancelled.' : `Google: ${err}`);
  if (url.searchParams.get('state') !== expectedState) {
    throw new Error('Sign-in failed a security check (state mismatch). Please try again.');
  }
  const code = url.searchParams.get('code');
  if (!code) throw new Error('Google did not return an authorization code.');
  return code;
}

interface TokenResponse {
  access_token: string;
  expires_in: number;
  refresh_token?: string;
  id_token?: string;
  scope?: string;
  error?: string;
  error_description?: string;
}

function toTokens(t: TokenResponse, now: number): GoogleTokens {
  return {
    accessToken: t.access_token,
    // Refresh a minute early.
    expiresAt: now + (t.expires_in - 60) * 1000,
    refreshToken: t.refresh_token,
    idToken: t.id_token,
    scopes: t.scope?.split(' ').filter(Boolean),
  };
}

export async function exchangeCode(opts: {
  client: GoogleClient;
  code: string;
  verifier: string;
  redirectUri: string;
  fetchFn?: Fetch;
  now?: () => number;
}): Promise<GoogleTokens> {
  const res = await (opts.fetchFn ?? appFetch())(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code: opts.code,
      code_verifier: opts.verifier,
      redirect_uri: opts.redirectUri,
      client_id: opts.client.clientId,
      client_secret: opts.client.clientSecret,
    }).toString(),
  });
  const data = (await res.json()) as TokenResponse;
  if (!res.ok || data.error) {
    throw new Error(
      `Google token exchange failed: ${data.error_description ?? data.error ?? res.status}`,
    );
  }
  return toTokens(data, (opts.now ?? Date.now)());
}

/**
 * Keeps a valid Drive access token. Refresh token lives in the keychain; the access token
 * only in memory. On `invalid_grant` (revoked, or 7-day expiry while the OAuth app is in
 * "Testing" mode) it clears the refresh token and throws GoogleAuthExpiredError.
 */
export class DriveTokenManager {
  private current: GoogleTokens | null = null;
  private inflight: Promise<string> | null = null;

  constructor(
    private readonly client: GoogleClient,
    private readonly fetchFn: Fetch = appFetch(),
    private readonly store = secrets,
    private readonly now: () => number = Date.now,
  ) {}

  async save(tokens: GoogleTokens): Promise<void> {
    this.current = tokens;
    if (tokens.refreshToken) await this.store.set(REFRESH_KEY, tokens.refreshToken);
  }

  async clear(): Promise<void> {
    this.current = null;
    await this.store.remove(REFRESH_KEY);
  }

  async hasRefreshToken(): Promise<boolean> {
    return (await this.store.get(REFRESH_KEY)) != null;
  }

  async getAccessToken(): Promise<string> {
    if (this.current && this.current.expiresAt > this.now()) return this.current.accessToken;
    // De-duplicate concurrent refreshes (several Drive calls start at once).
    this.inflight ??= this.refresh().finally(() => (this.inflight = null));
    return this.inflight;
  }

  private async refresh(): Promise<string> {
    const refreshToken = await this.store.get(REFRESH_KEY);
    if (!refreshToken)
      throw new GoogleAuthExpiredError('Connect Google Drive to search project files.');
    let res: Response;
    try {
      res = await this.fetchFn(TOKEN_URL, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: refreshToken,
          client_id: this.client.clientId,
          client_secret: this.client.clientSecret,
        }).toString(),
      });
    } catch {
      throw new Error('Could not reach Google to refresh Drive access. Check your connection.');
    }
    const data = (await res.json()) as TokenResponse;
    if (data.error === 'invalid_grant' || res.status === 400 || res.status === 401) {
      await this.clear();
      throw new GoogleAuthExpiredError();
    }
    if (!res.ok || data.error)
      throw new Error(`Google refresh failed: ${data.error ?? res.status}`);
    // Google usually doesn't rotate refresh tokens; keep the old one unless a new one arrives.
    this.current = toTokens(
      { ...data, refresh_token: data.refresh_token ?? refreshToken },
      this.now(),
    );
    if (data.refresh_token) await this.store.set(REFRESH_KEY, data.refresh_token);
    return this.current.accessToken;
  }
}

export interface InteractiveSignInResult {
  tokens: GoogleTokens;
  rawNonce: string;
}

/** Full interactive flow (steps 1–3). The caller then signs in to Supabase with the id token. */
export async function signInWithGoogleInteractive(deps: {
  client: GoogleClient;
  loopback: (onPort: (port: number) => Promise<void>) => Promise<URL>;
  openUrl: (url: string) => Promise<void>;
  fetchFn?: Fetch;
  loginHint?: string;
  /** Aborting stops waiting for the browser; a late redirect is then ignored. */
  signal?: AbortSignal;
}): Promise<InteractiveSignInResult> {
  const verifier = randomString(48);
  const state = randomString(16);
  const rawNonce = randomString(16);
  const challenge = await codeChallenge(verifier);
  const hashedNonce = await hashNonce(rawNonce);
  let redirectUri = '';

  const callback = await untilAborted(
    deps.signal,
    deps.loopback(async (port) => {
      redirectUri = `http://127.0.0.1:${port}/callback`;
      await deps.openUrl(
        buildAuthUrl({
          client: deps.client,
          redirectUri,
          challenge,
          state,
          hashedNonce,
          loginHint: deps.loginHint,
        }),
      );
    }),
  );
  const code = parseCallback(callback, state);
  const tokens = await exchangeCode({
    client: deps.client,
    code,
    verifier,
    redirectUri,
    fetchFn: deps.fetchFn,
  });
  if (!tokens.idToken) throw new Error('Google did not return an ID token.');
  return { tokens, rawNonce };
}

function untilAborted<T>(signal: AbortSignal | undefined, p: Promise<T>): Promise<T> {
  if (!signal) return p;
  if (signal.aborted) return Promise.reject(new SignInCancelledError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new SignInCancelledError());
    signal.addEventListener('abort', onAbort, { once: true });
    p.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

export const googleClient: GoogleClient = {
  clientId: import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '',
  clientSecret: import.meta.env.VITE_GOOGLE_CLIENT_SECRET ?? '',
};

export const driveTokens = new DriveTokenManager(googleClient);
