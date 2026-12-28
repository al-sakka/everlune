import { randomId, randomToken, sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Accounts and sessions. Couples sign in with Google (./google) or a code sent by email
 * (./email-codes); both prove the address, so they open the same account. A session is a random
 * 256-bit token in an httpOnly cookie, and only its SHA-256 is stored, so a database leak does
 * not leak sessions.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** How long a sign-in lasts after the last visit (`renewSession`). */
export const SESSION_TTL_MS = 30 * DAY_MS;

export interface User {
  readonly id: string;
  readonly email: string;
  readonly name: string | null;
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

/** A verified identity from a sign-in provider. */
export interface ProviderProfile {
  readonly provider: 'google';
  /** The provider's stable user id. */
  readonly subject: string;
  /** Only addresses the provider has verified are accepted. */
  readonly email: string;
  readonly name: string | null;
}

const USER_COLUMNS = 'users.id, users.email, users.name';

/** The account with a verified address, created when there is none. */
const accountFor = async (
  db: SqlDatabase,
  email: string,
  name: string | null,
  now: number,
): Promise<User> => {
  await db
    .prepare(
      'INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?) ON CONFLICT (email) DO NOTHING',
    )
    .bind(randomId(), email, name, now)
    .run();
  const user = await db
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE email = ?`)
    .bind(email)
    .first<User>();
  if (!user) throw new Error('User was not created');
  return user;
};

/** The account of someone who proved the address is theirs (./email-codes). */
export const signInWithEmail = (db: SqlDatabase, email: string, now: number): Promise<User> =>
  accountFor(db, normalizeEmail(email), null, now);

/**
 * Finds or creates the account for a provider identity:
 *  1. the account already linked to this provider id;
 *  2. otherwise the account with the same (verified) email, which is then linked;
 *  3. otherwise a new account.
 * The stored name and email follow the provider's latest values.
 */
export const signInWithProvider = async (
  db: SqlDatabase,
  profile: ProviderProfile,
  now: number,
): Promise<User> => {
  const email = normalizeEmail(profile.email);
  const linked = await db
    .prepare(
      `SELECT ${USER_COLUMNS} FROM oauth_accounts JOIN users ON users.id = oauth_accounts.user_id
       WHERE oauth_accounts.provider = ? AND oauth_accounts.subject = ?`,
    )
    .bind(profile.provider, profile.subject)
    .first<User>();

  let userId = linked?.id;
  if (!userId) {
    userId = (await accountFor(db, email, profile.name, now)).id;
    await db
      .prepare(
        `INSERT INTO oauth_accounts (provider, subject, user_id, created_at) VALUES (?, ?, ?, ?)
         ON CONFLICT (provider, subject) DO NOTHING`,
      )
      .bind(profile.provider, profile.subject, userId, now)
      .run();
  }

  // Keep the name and email current; an email now used by another account stays as it was.
  await db
    .prepare(
      `UPDATE users SET name = COALESCE(?1, name),
         email = CASE WHEN EXISTS (SELECT 1 FROM users WHERE email = ?2 AND id != ?3)
                      THEN email ELSE ?2 END
       WHERE id = ?3`,
    )
    .bind(profile.name, email, userId)
    .run();
  const user = await db
    .prepare(`SELECT ${USER_COLUMNS} FROM users WHERE id = ?`)
    .bind(userId)
    .first<User>();
  if (!user) throw new Error('User was not found');
  return user;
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
      `SELECT ${USER_COLUMNS} FROM sessions JOIN users ON users.id = sessions.user_id
       WHERE sessions.token_hash = ? AND sessions.expires_at > ?`,
    )
    .bind(await sha256(token), now)
    .first<User>();

/**
 * A visit starts the session's time again, at most once a day to spare the database. False when
 * there was nothing to do, or the session has ended.
 */
export const renewSession = async (
  db: SqlDatabase,
  token: string,
  now: number,
): Promise<boolean> => {
  const { meta } = await db
    .prepare(
      `UPDATE sessions SET expires_at = ?1
       WHERE token_hash = ?2 AND expires_at > ?3 AND expires_at <= ?4`,
    )
    .bind(now + SESSION_TTL_MS, await sha256(token), now, now + SESSION_TTL_MS - DAY_MS)
    .run();
  return meta.changes > 0;
};

export const deleteSession = async (db: SqlDatabase, token: string): Promise<void> => {
  await db
    .prepare('DELETE FROM sessions WHERE token_hash = ?')
    .bind(await sha256(token))
    .run();
};
