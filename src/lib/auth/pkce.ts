// PKCE + nonce helpers (RFC 7636). Uses WebCrypto, available in the webview and in Node 20+.

function base64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomString(byteLength = 32): string {
  return base64url(crypto.getRandomValues(new Uint8Array(byteLength)));
}

async function sha256(input: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input)));
}

export async function codeChallenge(verifier: string): Promise<string> {
  return base64url(await sha256(verifier));
}

/** Supabase expects Google's `nonce` to be the hex SHA-256 of the raw nonce it receives. */
export async function hashNonce(raw: string): Promise<string> {
  return [...(await sha256(raw))].map((b) => b.toString(16).padStart(2, '0')).join('');
}
