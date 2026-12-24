import { pkceChallenge } from './crypto';
import type { ProviderProfile } from './auth';

/**
 * "Sign in with Google": OpenID Connect authorization-code flow with PKCE.
 *
 *  - `state` (CSRF) and `nonce` (replay) are random per attempt and kept, with the PKCE
 *    verifier, in a short-lived httpOnly cookie until Google sends the browser back.
 *  - The code is exchanged server-to-server with the client secret, and the ID token comes
 *    straight from Google's token endpoint over TLS, so (OpenID Connect Core §3.1.3.7) its
 *    claims are checked (issuer, audience, expiry, nonce, verified email) instead of its
 *    signature.
 *
 * Endpoints can be overridden for tests (GOOGLE_AUTHORIZE_URL, GOOGLE_TOKEN_URL).
 */

export interface GoogleConfig {
  readonly clientId: string;
  readonly clientSecret: string;
  readonly authorizeUrl: string;
  readonly tokenUrl: string;
}

/** A configured value, or undefined when missing or blank. */
const setting = (value: string | undefined) => {
  const trimmed = value?.trim();
  return trimmed === '' ? undefined : trimmed;
};

export const googleConfig = (env = process.env): GoogleConfig | null => {
  const clientId = setting(env['GOOGLE_CLIENT_ID']);
  const clientSecret = setting(env['GOOGLE_CLIENT_SECRET']);
  if (!clientId || !clientSecret) return null;
  return {
    clientId,
    clientSecret,
    authorizeUrl:
      setting(env['GOOGLE_AUTHORIZE_URL']) ?? 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: setting(env['GOOGLE_TOKEN_URL']) ?? 'https://oauth2.googleapis.com/token',
  };
};

const ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);

export const authorizationUrl = async (
  config: GoogleConfig,
  {
    redirectUri,
    state,
    nonce,
    verifier,
  }: { redirectUri: string; state: string; nonce: string; verifier: string },
): Promise<string> => {
  const url = new URL(config.authorizeUrl);
  url.search = new URLSearchParams({
    client_id: config.clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    nonce,
    code_challenge: await pkceChallenge(verifier),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return url.toString();
};

const decodePart = (part: string): unknown => {
  const base64 = part.replace(/-/g, '+').replace(/_/g, '/');
  const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
};

export type GoogleError =
  'exchange-failed' | 'invalid-token' | 'unverified-email' | 'wrong-audience' | 'expired';

/** Validates an ID token's claims (see the note at the top) and returns the identity. */
export const profileFromIdToken = (
  idToken: string,
  { clientId, nonce, now }: { clientId: string; nonce: string; now: number },
): ProviderProfile | GoogleError => {
  const [, payload] = idToken.split('.');
  if (!payload) return 'invalid-token';
  let claims: Record<string, unknown>;
  try {
    const decoded = decodePart(payload);
    if (typeof decoded !== 'object' || decoded === null) return 'invalid-token';
    claims = decoded as Record<string, unknown>;
  } catch {
    return 'invalid-token';
  }
  const { iss, aud, exp, sub, email, name } = claims;
  if (typeof iss !== 'string' || !ISSUERS.has(iss)) return 'invalid-token';
  if (aud !== clientId) return 'wrong-audience';
  if (typeof exp !== 'number' || exp * 1000 <= now) return 'expired';
  if (claims['nonce'] !== nonce) return 'invalid-token';
  if (typeof sub !== 'string' || sub.length === 0) return 'invalid-token';
  if (typeof email !== 'string' || !email.includes('@')) return 'invalid-token';
  // Google sends a boolean; very old tokens used the string "true".
  const verified = claims['email_verified'];
  if (verified !== true && verified !== 'true') return 'unverified-email';
  return {
    provider: 'google',
    subject: sub,
    email,
    name: typeof name === 'string' && name.trim() ? name.trim().slice(0, 120) : null,
  };
};

/** Exchanges the authorization code for the user's identity. */
export const exchangeCode = async (
  config: GoogleConfig,
  {
    code,
    redirectUri,
    verifier,
    nonce,
    now,
  }: { code: string; redirectUri: string; verifier: string; nonce: string; now: number },
): Promise<ProviderProfile | GoogleError> => {
  const response = await fetch(config.tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      client_id: config.clientId,
      client_secret: config.clientSecret,
      redirect_uri: redirectUri,
      code_verifier: verifier,
    }),
    signal: AbortSignal.timeout(10_000),
  }).catch(() => undefined);
  if (!response?.ok) {
    console.error('[everlune] Google token exchange failed', response?.status ?? 'network');
    return 'exchange-failed';
  }
  const body = (await response.json().catch(() => ({}))) as { id_token?: unknown };
  if (typeof body.id_token !== 'string') return 'exchange-failed';
  return profileFromIdToken(body.id_token, { clientId: config.clientId, nonce, now });
};
