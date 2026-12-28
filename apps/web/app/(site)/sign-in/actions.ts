'use server';

import { cookies } from 'next/headers';
import { CODE_LENGTH, codeDigits } from '@/lib/code-digits';
import { signInWithEmail } from '@/lib/server/auth';
import { emailFromEnv, sendEmail } from '@/lib/server/email';
import {
  awaitedEmail,
  checkCode,
  CODE_TTL_MS,
  readEmail,
  sendCode,
} from '@/lib/server/email-codes';
import { getPlatform } from '@/lib/server/platform';
import {
  clientAddress,
  CODE_COOKIE,
  cookieOptions,
  safeNext,
  startSession,
} from '@/lib/server/request';

/** Where signing in by email is: asking for the address, or for the code sent to it. */
export type EmailSignInState =
  | { readonly step: 'email'; readonly email?: string; readonly error?: string }
  | {
      readonly step: 'code';
      readonly email: string;
      readonly error?: string;
      /** The error is not about the digits they typed: those stay in the squares. */
      readonly keep?: boolean;
      /** When this page sent a code, and whether it was another one. */
      readonly sentAt?: number;
      readonly again?: boolean;
      /** The code was right: they are signed in, and this is where they were going. */
      readonly goTo?: string;
    };

const MESSAGES = {
  email: 'Enter your email address, like name@example.com.',
  busy: 'Too many codes have been sent today. Please try again tomorrow.',
  broken: 'Something went wrong on our side. Please try again.',
  failed: 'We could not send the email just now. Please try again.',
  code: 'Enter the six digits from the email.',
  wrong: 'That code is not right. Check the newest email from us and try again.',
  over: 'That code no longer works. Ask for a new one.',
} as const;

/**
 * One form with three answers (`intent`): `send` a code (again), `verify` it, or `restart` with
 * another way in. The address awaiting a code is remembered by cookie.
 */
export async function emailSignInAction(
  next: string,
  state: EmailSignInState,
  form: FormData,
): Promise<EmailSignInState> {
  try {
    return await answer(next, state, form);
  } catch (error) {
    // The database did not answer: they keep their place instead of losing the page.
    console.error('[everlune] email sign-in failed', error instanceof Error ? error.message : '');
    return state.step === 'code'
      ? { ...state, error: MESSAGES.broken, keep: true }
      : { ...state, error: MESSAGES.broken };
  }
}

async function answer(
  next: string,
  state: EmailSignInState,
  form: FormData,
): Promise<EmailSignInState> {
  const intent = form.get('intent');
  const jar = await cookies();
  const token = jar.get(CODE_COOKIE)?.value;
  const { db } = await getPlatform();
  const now = Date.now();

  if (intent === 'restart') {
    jar.delete(CODE_COOKIE);
    return { step: 'email', ...(state.email ? { email: state.email } : {}) };
  }

  if (intent === 'send') {
    const again = state.step === 'code';
    const typed = again ? state.email : form.get('email');
    const email = readEmail(typed);
    const stay = (error: string): EmailSignInState =>
      again
        ? { ...state, error, keep: true }
        : { step: 'email', error, ...(typeof typed === 'string' ? { email: typed } : {}) };
    if (!email) return stay(MESSAGES.email);
    const config = emailFromEnv();
    if (!config) return stay(MESSAGES.failed);
    const sent = await sendCode(db, {
      email,
      address: await clientAddress(),
      previous: token,
      now,
      send: (message) => sendEmail(config, message),
    });
    if (sent.status === 'busy' && sent.minutes) {
      const wait = sent.minutes === 1 ? 'a minute' : `${String(sent.minutes)} minutes`;
      return stay(`You have asked for several codes. Use the newest one, or try again in ${wait}.`);
    }
    if (sent.status !== 'sent') return stay(MESSAGES[sent.status]);
    jar.set(CODE_COOKIE, sent.token, await cookieOptions(CODE_TTL_MS / 1000));
    return { step: 'code', email, sentAt: now, again };
  }

  const waiting = token ? await awaitedEmail(db, token, now) : undefined;
  const email = waiting ?? state.email;
  if (!email) return { step: 'email' };
  if (!token || !waiting) return { step: 'code', email, error: MESSAGES.over };
  // As it was, with the wait before another code still running.
  const retry = (error: string, keep = false): EmailSignInState => ({
    ...(state.step === 'code' ? state : { step: 'code' }),
    email,
    error,
    keep,
  });
  const typed = form.get('code');
  const code = codeDigits(typeof typed === 'string' ? typed : '');
  // Not a guess: a slip of the finger does not cost a try.
  if (code.length !== CODE_LENGTH) return retry(MESSAGES.code, true);
  const check = await checkCode(db, { token, code, now });
  if (check.status === 'over') return { step: 'code', email, error: MESSAGES.over };
  if (check.status === 'wrong') return retry(MESSAGES.wrong);
  jar.delete(CODE_COOKIE);
  await startSession(db, (await signInWithEmail(db, check.email, now)).id, now);
  // The page says so and moves on by itself (EmailSignIn.tsx).
  return { step: 'code', email, goTo: safeNext(next) };
}
