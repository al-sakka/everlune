import { DEFAULT_LANGUAGE, directionOf, type Language } from '../language';
import { z } from 'zod';
import { CODE_LENGTH } from '../code-digits';
import { allow, normalizeEmail } from './auth';
import { randomDigits, randomToken, safeEqual, sha256 } from './crypto';
import { type Email, emailsPerDay } from './email';
import type { SqlDatabase } from './platform/types';

/**
 * Signing in with a six-digit code sent by email. The code only works in the browser that asked
 * for it (a random token in its cookie), once, for ten minutes and for a few tries, so guessing is
 * hopeless and nobody can use up or replace someone else's code.
 */

export const CODE_TTL_MS = 10 * 60 * 1000;
export const TRIES_PER_CODE = 5;
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
export const CODES_PER_ADDRESS = 10;
/** Also what an inbox can be made to receive by someone else. */
export const CODES_PER_EMAIL = 5;
const CODES_PER_EMAIL_A_DAY = 12;
/** Of the day's emails; the rest is left for answering customers. */
const codesPerDay = () => Math.floor(emailsPerDay() * 0.9);
/** Counts everything sent in a day, welcomes too (./welcome). */
export const DAILY_EMAILS = 'code';

const emailSchema = z.email().max(254);

/** The address as accounts store it, or undefined when it cannot be one. */
export const readEmail = (value: unknown): string | undefined => {
  const parsed = emailSchema.safeParse(typeof value === 'string' ? normalizeEmail(value) : value);
  return parsed.success ? parsed.data : undefined;
};

const CODE_EMAIL = {
  en: {
    subject: (code: string) => `${code} is your Everlune code`,
    lead: 'Your sign-in code is',
    use: 'Enter it on the page where you asked for it. It works for 10 minutes.',
    ignore:
      'If you did not ask for this code, you can ignore this email. Never share the code with anyone.',
  },
  ar: {
    subject: (code: string) => `${code} هو كود الدخول إلى Everlune`,
    lead: 'كود تسجيل الدخول هو',
    use: 'أدخله في الصفحة التي طلبته منها. يعمل لمدة 10 دقائق.',
    ignore: 'إن لم تطلب هذا الكود، فتجاهل هذه الرسالة. لا تشارك الكود مع أحد.',
  },
} as const;

const codeEmail = (to: string, code: string, language: Language): Email => {
  const copy = CODE_EMAIL[language];
  return {
    to,
    subject: copy.subject(code),
    text: `${copy.lead} ${code}

${copy.use}

${copy.ignore}
`,
    html: `<!doctype html><html lang="${language}" dir="${directionOf(language)}"><body style="margin:0;padding:32px 16px;background:#fbf8fa;color:#2b1424;font-family:Helvetica,Arial,sans-serif">
<div dir="${directionOf(language)}" style="max-width:440px;margin:0 auto;padding:32px;background:#ffffff;border:1px solid #eae3e8;border-radius:16px">
<p style="margin:0 0 24px;font-family:Georgia,serif;font-size:22px">Everlune</p>
<p style="margin:0 0 8px;font-size:16px;line-height:1.5">${copy.lead}</p>
<p style="margin:0 0 24px;font-size:34px;font-weight:bold;letter-spacing:6px">${code}</p>
<p style="margin:0 0 16px;font-size:16px;line-height:1.5">${copy.use}</p>
<p style="margin:0;font-size:14px;line-height:1.5;color:#6d5967">${copy.ignore}</p>
</div></body></html>`,
  };
};

const hashOf = (token: string, code: string) => sha256(`${token}:${code}`);

export type CodeRequest =
  | { readonly status: 'sent'; /** For this browser's cookie. */ readonly token: string }
  /** Over a limit; `minutes` until they may ask again, when it is within the hour. */
  | { readonly status: 'busy'; readonly minutes?: number }
  | { readonly status: 'failed' };

const inboxKey = async (email: string) => `code:to:${await sha256(email)}`;

export const sendCode = async (
  db: SqlDatabase,
  {
    email,
    address,
    previous,
    remember = false,
    language = DEFAULT_LANGUAGE,
    now,
    send,
  }: {
    readonly email: string;
    readonly address: string;
    /** This browser's earlier attempt, which the new code replaces. */
    readonly previous?: string | undefined;
    /** Whether to remember this browser once the code is right (remembered-devices.ts). */
    readonly remember?: boolean;
    readonly language?: Language;
    readonly now: number;
    readonly send: (email: Email) => Promise<boolean>;
  },
): Promise<CodeRequest> => {
  const inbox = await inboxKey(email);
  // Narrowest first: whoever is over their own limit does not use up anyone else's.
  const hourly = [
    [`code:from:${address}`, CODES_PER_ADDRESS],
    [inbox, CODES_PER_EMAIL],
  ] as const;
  for (const [key, limit] of hourly) {
    if (await allow(db, key, limit, HOUR, now)) continue;
    const row = await db
      .prepare('SELECT window_start FROM rate_limits WHERE key = ?')
      .bind(key)
      .first<{ window_start: number }>();
    const left = (row?.window_start ?? now) + HOUR - now;
    return { status: 'busy', minutes: Math.max(1, Math.ceil(left / 60_000)) };
  }
  const allowed =
    (await allow(db, `${inbox}:day`, CODES_PER_EMAIL_A_DAY, DAY, now)) &&
    (await allow(db, DAILY_EMAILS, codesPerDay(), DAY, now));
  if (!allowed) return { status: 'busy' };

  const token = randomToken();
  const code = randomDigits(CODE_LENGTH);
  const attempt = await sha256(token);
  await db
    .prepare(
      'INSERT INTO email_codes (attempt_hash, email, code_hash, expires_at, remember) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(attempt, email, await hashOf(token, code), now + CODE_TTL_MS, remember ? 1 : 0)
    .run();
  if (!(await send(codeEmail(email, code, language)))) {
    await db.prepare('DELETE FROM email_codes WHERE attempt_hash = ?').bind(attempt).run();
    return { status: 'failed' };
  }
  await db
    .prepare('DELETE FROM email_codes WHERE attempt_hash = ? OR expires_at <= ?')
    .bind(previous ? await sha256(previous) : '', now)
    .run();
  return { status: 'sent', token };
};

/** What this browser is waiting for a code for, while the code still works. */
export const awaitedCode = async (
  db: SqlDatabase,
  token: string,
  now: number,
): Promise<{ readonly email: string; readonly remember: boolean } | undefined> => {
  const row = await db
    .prepare(
      'SELECT email, remember FROM email_codes WHERE attempt_hash = ? AND expires_at > ? AND tries < ?',
    )
    .bind(await sha256(token), now, TRIES_PER_CODE)
    .first<{ email: string; remember: number }>();
  return row ? { email: row.email, remember: row.remember === 1 } : undefined;
};

export type CodeCheck =
  | { readonly status: 'right'; readonly email: string; readonly remember: boolean }
  | { readonly status: 'wrong' }
  /** Too old, used, or guessed at too often: only a new code helps. */
  | { readonly status: 'over' };

export const checkCode = async (
  db: SqlDatabase,
  { token, code, now }: { readonly token: string; readonly code: string; readonly now: number },
): Promise<CodeCheck> => {
  const attempt = await sha256(token);
  // Counted before comparing, so guesses sent at the same moment cannot outrun the limit.
  const row = await db
    .prepare(
      `UPDATE email_codes SET tries = tries + 1
       WHERE attempt_hash = ? AND expires_at > ? AND tries < ? RETURNING email, code_hash, tries, remember`,
    )
    .bind(attempt, now, TRIES_PER_CODE)
    .first<{ email: string; code_hash: string; tries: number; remember: number }>();
  if (!row) return { status: 'over' };
  if (!safeEqual(row.code_hash, await hashOf(token, code))) {
    return { status: row.tries < TRIES_PER_CODE ? 'wrong' : 'over' };
  }
  // Works once: of two requests with the right code, one deletes it.
  const { meta } = await db
    .prepare('DELETE FROM email_codes WHERE attempt_hash = ?')
    .bind(attempt)
    .run();
  if (meta.changes === 0) return { status: 'over' };
  // The inbox is theirs, so nobody was bothering it: its hourly limit starts again.
  await db
    .prepare('DELETE FROM rate_limits WHERE key = ?')
    .bind(await inboxKey(row.email))
    .run();
  return { status: 'right', email: row.email, remember: row.remember === 1 };
};
