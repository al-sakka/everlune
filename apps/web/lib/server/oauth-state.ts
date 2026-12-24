import 'server-only';
import { cookies } from 'next/headers';
import { randomToken } from './crypto';
import { cookieOptions, safeNext } from './request';

/**
 * The state of one Google sign-in attempt, kept in an httpOnly cookie scoped to /auth for ten
 * minutes: the `state` and `nonce` Google must echo back, the PKCE verifier, and where to go
 * afterwards. It is read once and deleted.
 */

const COOKIE = 'everlune_oauth';
const PATH = '/auth';

export interface OAuthAttempt {
  readonly state: string;
  readonly nonce: string;
  readonly verifier: string;
  readonly next: string;
}

export const beginAttempt = async (next: string | null): Promise<OAuthAttempt> => {
  const attempt = {
    state: randomToken(),
    nonce: randomToken(),
    verifier: randomToken(),
    next: safeNext(next),
  };
  // Tokens are base64url (no dots) and `next` is a plain path, so dots separate the parts.
  (await cookies()).set(
    COOKIE,
    [attempt.state, attempt.nonce, attempt.verifier, attempt.next].join('.'),
    { ...(await cookieOptions(10 * 60)), path: PATH },
  );
  return attempt;
};

export const takeAttempt = async (): Promise<OAuthAttempt | null> => {
  const store = await cookies();
  const value = store.get(COOKIE)?.value;
  store.set(COOKIE, '', { ...(await cookieOptions(0)), path: PATH });
  const [state, nonce, verifier, next, ...rest] = value?.split('.') ?? [];
  if (!state || !nonce || !verifier || !next || rest.length > 0) return null;
  return { state, nonce, verifier, next: safeNext(next) };
};
