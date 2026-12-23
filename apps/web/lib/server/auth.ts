import { hmacSha256, randomCode, randomId, randomToken, safeEqual, sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Passwordless sign-in: a six-digit code sent by email, then a session cookie.
 *
 *  - Codes are stored as HMAC-SHA256(secret, email:code), expire after 10 minutes and allow
 *    5 attempts; requesting a new code replaces the old one.
 *  - Sessions are random 256-bit tokens; only their SHA-256 is stored.
 *  - Signing in and signing up are the same flow, so responses reveal nothing about whether
 *    an address has an account.
 */

export const CODE_TTL_MS = 10 * 60 * 1000;
export const CODE_ATTEMPTS = 5;
export const CODE_RESEND_MS = 30 * 1000;
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export interface User {
  readonly id: string;
  readonly email: string;
}

/** Fixed-window rate limit. Returns true when the action is allowed. */
export const allow = async (
  db: SqlDatabase,
  key: string,
  limit: number,
  windowMs: number,
  now: number,
): Promise<boolean> => {
  const expired = now - windowMs;
  const row = await db
    .prepare(
      `INSERT INTO rate_limits (key, window_start, count) VALUES (?1, ?2, 1)
       ON CONFLICT (key) DO UPDATE SET
         count = CASE WHEN window_start <= ?3 THEN 1 ELSE count + 1 END,
         window_start = CASE WHEN window_start <= ?3 THEN ?2 ELSE window_start END
       RETURNING count`,
    )
    .bind(key, now, expired)
    .first<{ count: number }>();
  return (row?.count ?? 1) <= limit;
};

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

const codeHash = (secret: string, email: string, code: string) =>
  hmacSha256(secret, `${email}:${code}`);

export type RequestCodeResult =
  | { readonly ok: true; readonly code: string }
  | { readonly ok: false; readonly reason: 'too-soon' | 'rate-limited' };

/** Issues a new code for `email` (normalised). The caller emails it. */
export const issueLoginCode = async (
  db: SqlDatabase,
  { email, secret, now }: { email: string; secret: string; now: number },
): Promise<RequestCodeResult> => {
  const pending = await db
    .prepare('SELECT created_at FROM login_codes WHERE email = ?')
    .bind(email)
    .first<{ created_at: number }>();
  if (pending && now - pending.created_at < CODE_RESEND_MS)
    return { ok: false, reason: 'too-soon' };
  if (!(await allow(db, `code:${email}`, 6, 60 * 60 * 1000, now))) {
    return { ok: false, reason: 'rate-limited' };
  }
  const code = randomCode();
  await db
    .prepare(
      `INSERT INTO login_codes (email, code_hash, attempts, created_at, expires_at)
       VALUES (?1, ?2, 0, ?3, ?4)
       ON CONFLICT (email) DO UPDATE SET
         code_hash = excluded.code_hash, attempts = 0,
         created_at = excluded.created_at, expires_at = excluded.expires_at`,
    )
    .bind(email, await codeHash(secret, email, code), now, now + CODE_TTL_MS)
    .run();
  return { ok: true, code };
};

export type VerifyCodeResult =
  | { readonly ok: true; readonly user: User }
  | { readonly ok: false; readonly reason: 'invalid' | 'expired' };

/** Checks a code; on success consumes it and returns the (possibly new) user. */
export const verifyLoginCode = async (
  db: SqlDatabase,
  { email, code, secret, now }: { email: string; code: string; secret: string; now: number },
): Promise<VerifyCodeResult> => {
  const row = await db
    .prepare('SELECT code_hash, attempts, expires_at FROM login_codes WHERE email = ?')
    .bind(email)
    .first<{ code_hash: string; attempts: number; expires_at: number }>();
  if (!row) return { ok: false, reason: 'expired' };
  if (row.expires_at <= now || row.attempts >= CODE_ATTEMPTS) {
    await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
    return { ok: false, reason: 'expired' };
  }
  const candidate = /^\d{6}$/.test(code) ? await codeHash(secret, email, code) : '';
  if (!safeEqual(candidate, row.code_hash)) {
    await db
      .prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE email = ?')
      .bind(email)
      .run();
    return { ok: false, reason: 'invalid' };
  }
  await db.prepare('DELETE FROM login_codes WHERE email = ?').bind(email).run();
  await db
    .prepare(
      'INSERT INTO users (id, email, created_at) VALUES (?, ?, ?) ON CONFLICT (email) DO NOTHING',
    )
    .bind(randomId(), email, now)
    .run();
  const user = await db
    .prepare('SELECT id, email FROM users WHERE email = ?')
    .bind(email)
    .first<User>();
  if (!user) throw new Error('User was not created');
  return { ok: true, user };
};

export const createSession = async (db: SqlDatabase, userId: string, now: number) => {
  const token = randomToken();
  await db
    .prepare(
      'INSERT INTO sessions (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
    )
    .bind(await sha256(token), userId, now, now + SESSION_TTL_MS)
    .run();
  return token;
};

export const userForSession = async (
  db: SqlDatabase,
  token: string,
  now: number,
): Promise<User | null> =>
  db
    .prepare(
      `SELECT users.id, users.email FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .bind(await sha256(token), now)
    .first<User>();

export const deleteSession = async (db: SqlDatabase, token: string): Promise<void> => {
  await db
    .prepare('DELETE FROM sessions WHERE token_hash = ?')
    .bind(await sha256(token))
    .run();
};

/** The signing secret: configured, or generated once and kept in the database. */
export const authSecret = async (db: SqlDatabase, configured?: string): Promise<string> => {
  if (configured && configured.length >= 32) return configured;
  await db
    .prepare(
      "INSERT INTO settings (key, value) VALUES ('auth_secret', ?) ON CONFLICT (key) DO NOTHING",
    )
    .bind(randomToken())
    .run();
  const row = await db
    .prepare("SELECT value FROM settings WHERE key = 'auth_secret'")
    .first<{ value: string }>();
  if (!row) throw new Error('Auth secret unavailable');
  return row.value;
};
