import { DEFAULT_LANGUAGE, type Language } from '../language';
import type { Look } from '../showcase-templates';
import { allow, normalizeEmail, type User } from './auth';
import { sha256 } from './crypto';
import { type Email, emailsPerDay } from './email';
import { DAILY_EMAILS } from './email-codes';
import type { SqlDatabase } from './platform/types';
import { welcomeEmail } from './welcome-email';

/**
 * The welcome email: once in a lifetime for an address, after signing in
 * (migrations/0010_welcome_emails.sql).
 */

const DAY_MS = 24 * 60 * 60 * 1000;
/**
 * Codes and welcomes share the day's emails, and a code matters more: past this many, the rest of
 * the day is for codes, and a welcome waits for the next time that person signs in.
 */
export const welcomesUntil = () => Math.floor(emailsPerDay() * 0.6);

const emailsToday = async (db: SqlDatabase, now: number): Promise<number> => {
  const row = await db
    .prepare('SELECT count FROM rate_limits WHERE key = ? AND window_start > ?')
    .bind(DAILY_EMAILS, now - DAY_MS)
    .first<{ count: number }>();
  return row?.count ?? 0;
};

/** Sends it unless this address has had it. Returns whether it was sent now. */
export const sendWelcome = async (
  db: SqlDatabase,
  {
    user,
    look,
    language = DEFAULT_LANGUAGE,
    now,
    send,
  }: {
    readonly user: User;
    /** The design they last chose to create with. */
    readonly look?: Look | undefined;
    readonly language?: Language;
    readonly now: number;
    readonly send: (email: Email) => Promise<boolean>;
  },
): Promise<boolean> => {
  const hash = await sha256(normalizeEmail(user.email));
  const before = await db
    .prepare('SELECT 1 AS had FROM welcome_emails WHERE email_hash = ?')
    .bind(hash)
    .first();
  if (before || (await emailsToday(db, now)) >= welcomesUntil()) return false;

  // Taken before sending: of two sign-ins at once, one sends it.
  const { meta } = await db
    .prepare(
      'INSERT INTO welcome_emails (email_hash, sent_at) VALUES (?, ?) ON CONFLICT DO NOTHING',
    )
    .bind(hash, now)
    .run();
  if (meta.changes === 0) return false;
  await allow(db, DAILY_EMAILS, welcomesUntil(), DAY_MS, now);
  const invitation = await db
    .prepare('SELECT 1 AS has FROM invitations WHERE owner_id = ? LIMIT 1')
    .bind(user.id)
    .first();
  const email = welcomeEmail({
    to: user.email,
    name: user.name,
    look,
    language,
    hasInvitation: invitation !== null,
  });
  // The key covers an answer that got lost: asking again does not send a second one.
  if (await send({ ...email, idempotencyKey: `welcome-${hash}` })) return true;
  await db.prepare('DELETE FROM welcome_emails WHERE email_hash = ?').bind(hash).run();
  return false;
};
