import { REMEMBER_DAYS } from '../remember-days';
import type { User } from './auth';
import { randomToken, sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Browsers that may sign in to one account without a code (migrations/0009_remembered_devices.sql).
 * What proves who it is remains the code once entered there: the browser keeps a random secret from
 * then on. The address alone opens nothing anywhere else.
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/** Not extended by visits: every so often the inbox is proven again. */
export const REMEMBER_MS = REMEMBER_DAYS * DAY_MS;

/** Remembers a browser that has just proven its address. Returns the secret for its cookie. */
export const rememberDevice = async (
  db: SqlDatabase,
  {
    userId,
    previous,
    now,
  }: {
    readonly userId: string;
    /** What this browser's cookie held until now: it keeps one account at a time. */
    readonly previous?: string | undefined;
    readonly now: number;
  },
): Promise<string> => {
  const token = randomToken();
  const [hash, old] = await Promise.all([sha256(token), previous ? sha256(previous) : '']);
  await db.batch([
    db
      .prepare('DELETE FROM remembered_devices WHERE token_hash = ? OR expires_at <= ?')
      .bind(old, now),
    db
      .prepare(
        'INSERT INTO remembered_devices (token_hash, user_id, created_at, expires_at) VALUES (?, ?, ?, ?)',
      )
      .bind(hash, userId, now, now + REMEMBER_MS),
  ]);
  return token;
};

/** The account with this address (normalised), when this browser is remembered for it. */
export const userForDevice = async (
  db: SqlDatabase,
  { token, email, now }: { readonly token: string; readonly email: string; readonly now: number },
): Promise<User | null> =>
  db
    .prepare(
      `SELECT users.id, users.email, users.name
       FROM remembered_devices d JOIN users ON users.id = d.user_id
       WHERE d.token_hash = ? AND d.expires_at > ? AND users.email = ?`,
    )
    .bind(await sha256(token), now, email)
    .first<User>();

/** Until when this browser is remembered for an account; undefined when it is not. */
export const rememberedUntil = async (
  db: SqlDatabase,
  { token, userId, now }: { readonly token: string; readonly userId: string; readonly now: number },
): Promise<number | undefined> => {
  const row = await db
    .prepare(
      `SELECT expires_at FROM remembered_devices
       WHERE token_hash = ? AND user_id = ? AND expires_at > ?`,
    )
    .bind(await sha256(token), userId, now)
    .first<{ expires_at: number }>();
  return row?.expires_at;
};

export const forgetDevice = async (db: SqlDatabase, token: string): Promise<void> => {
  await db
    .prepare('DELETE FROM remembered_devices WHERE token_hash = ?')
    .bind(await sha256(token))
    .run();
};

/** Ends every sign-in to an account and forgets every browser, this one included. */
export const signOutEverywhere = async (db: SqlDatabase, userId: string): Promise<void> => {
  await db.batch([
    db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId),
    db.prepare('DELETE FROM remembered_devices WHERE user_id = ?').bind(userId),
  ]);
};
