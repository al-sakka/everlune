'use server';

import { cookies } from 'next/headers';
import { CODE_LENGTH, codeDigits } from '@/lib/code-digits';
import { arabicCount, type Words } from '@/lib/language';
import { signInWithEmail } from '@/lib/server/auth';
import { emailFromEnv, sendEmail } from '@/lib/server/email';
import { awaitedCode, checkCode, CODE_TTL_MS, readEmail, sendCode } from '@/lib/server/email-codes';
import { requestLanguage } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { userForDevice } from '@/lib/server/remembered-devices';
import {
  clientAddress,
  CODE_COOKIE,
  cookieOptions,
  deviceToken,
  rememberThisDevice,
  safeNext,
  startSession,
} from '@/lib/server/request';

/** Where signing in by email is: asking for the address, or for the code sent to it. */
export type EmailSignInState =
  | {
      readonly step: 'email';
      readonly email?: string;
      readonly remember?: boolean;
      readonly error?: Words;
    }
  | {
      readonly step: 'code';
      readonly email: string;
      /** They asked for this browser to be remembered. */
      readonly remember?: boolean;
      readonly error?: Words;
      /** The error is not about the digits they typed: those stay in the squares. */
      readonly keep?: boolean;
      /** When this page sent a code, and whether it was another one. */
      readonly sentAt?: number;
      readonly again?: boolean;
      /** The code was right, or this browser needs none: they are signed in, and this is where they were going. */
      readonly goTo?: string;
    };

const MESSAGES = {
  email: {
    en: 'Enter your email address, like name@example.com.',
    ar: 'أدخل بريدك الإلكتروني، مثل name@example.com.',
  },
  busy: {
    en: 'Too many codes have been sent today. Please try again tomorrow.',
    ar: 'بلغت الحد اليومي لرموز الدخول. يمكنك طلب رمز جديد غدًا.',
  },
  broken: {
    en: 'Something went wrong on our side. Please try again.',
    ar: 'حدث خطأ من جانبنا. حاول مجددًا.',
  },
  failed: {
    en: 'We could not send the email just now. Please try again.',
    ar: 'تعذّر إرسال الرسالة الآن. حاول مجددًا.',
  },
  code: {
    en: 'Enter the six digits from the email.',
    ar: 'أدخل الأرقام الستة الواردة في الرسالة.',
  },
  wrong: {
    en: 'That code is not right. Check the newest email from us and try again.',
    ar: 'الرمز غير صحيح. راجع أحدث رسالة وصلتك منّا وحاول مجددًا.',
  },
  over: {
    en: 'That code no longer works. Ask for a new one.',
    ar: 'انتهت صلاحية الرمز. اطلب رمزًا جديدًا.',
  },
} as const satisfies Record<string, Words>;

/**
 * One form with three answers (`intent`): `send` a code (again), `verify` it, or `restart` with
 * another way in. The address awaiting a code is remembered by cookie. A browser remembered for the
 * address is signed in straight away instead.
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
    return {
      step: 'email',
      remember: state.remember ?? false,
      ...(state.email ? { email: state.email } : {}),
    };
  }

  if (intent === 'send') {
    const again = state.step === 'code';
    const typed = again ? state.email : form.get('email');
    const remember = again ? (state.remember ?? false) : form.get('remember') === 'on';
    const email = readEmail(typed);
    const stay = (error: Words): EmailSignInState =>
      again
        ? { ...state, error, keep: true }
        : {
            step: 'email',
            error,
            remember,
            ...(typeof typed === 'string' ? { email: typed } : {}),
          };
    if (!email) return stay(MESSAGES.email);
    const device = again ? undefined : await deviceToken();
    const known = device ? await userForDevice(db, { token: device, email, now }) : null;
    if (known) {
      jar.delete(CODE_COOKIE);
      await startSession(db, known, now);
      return { step: 'code', email, goTo: safeNext(next) };
    }
    const config = emailFromEnv();
    if (!config) return stay(MESSAGES.failed);
    const sent = await sendCode(db, {
      email,
      address: await clientAddress(),
      previous: token,
      remember,
      now,
      language: await requestLanguage(),
      send: (message) => sendEmail(config, message),
    });
    if (sent.status === 'busy' && sent.minutes) {
      const { minutes } = sent;
      const wait = minutes === 1 ? 'a minute' : `${String(minutes)} minutes`;
      const waitArabic = arabicCount(minutes, {
        one: 'دقيقة',
        two: 'دقيقتين',
        few: 'دقائق',
        many: 'دقيقة',
        other: 'دقيقة',
      });
      return stay({
        en: `You have asked for several codes. Use the newest one, or try again in ${wait}.`,
        ar: `طلبت أكثر من رمز. استخدم آخر رمز وصلك، أو حاول مجددًا بعد ${waitArabic}.`,
      });
    }
    if (sent.status !== 'sent') return stay(MESSAGES[sent.status]);
    jar.set(CODE_COOKIE, sent.token, await cookieOptions(CODE_TTL_MS / 1000));
    return { step: 'code', email, remember, sentAt: now, again };
  }

  const waiting = token ? await awaitedCode(db, token, now) : undefined;
  const email = waiting?.email ?? state.email;
  const remember = waiting?.remember ?? state.remember ?? false;
  if (!email) return { step: 'email' };
  if (!token || !waiting) return { step: 'code', email, remember, error: MESSAGES.over };
  // As it was, with the wait before another code still running.
  const retry = (error: Words, keep = false): EmailSignInState => ({
    ...(state.step === 'code' ? state : { step: 'code' }),
    email,
    remember,
    error,
    keep,
  });
  const typed = form.get('code');
  const code = codeDigits(typeof typed === 'string' ? typed : '');
  // Not a guess: a slip of the finger does not cost a try.
  if (code.length !== CODE_LENGTH) return retry(MESSAGES.code, true);
  const check = await checkCode(db, { token, code, now });
  if (check.status === 'over') return { step: 'code', email, remember, error: MESSAGES.over };
  if (check.status === 'wrong') return retry(MESSAGES.wrong);
  jar.delete(CODE_COOKIE);
  const user = await signInWithEmail(db, check.email, now);
  if (check.remember) await rememberThisDevice(db, user.id, now);
  await startSession(db, user, now);
  // The page says so and moves on by itself (EmailSignIn.tsx).
  return { step: 'code', email, goTo: safeNext(next) };
}
