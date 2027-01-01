import { cookies, headers } from 'next/headers';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import styles from '@/components/editor/Editor.module.css';
import checkout from '@/components/checkout/Checkout.module.css';
import { EmailSignIn } from '@/components/checkout/EmailSignIn';
import { Progress } from '@/components/checkout/Progress';
import { StudioHeader } from '@/components/checkout/StudioHeader';
import { T } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { googleConfig } from '@/lib/server/google';
import { emailFromEnv } from '@/lib/server/email';
import { awaitedCode } from '@/lib/server/email-codes';
import { titled } from '@/lib/server/language';
import { getPlatform } from '@/lib/server/platform';
import { CODE_COOKIE, currentUser, safeNext } from '@/lib/server/request';

export const generateMetadata = titled(
  { en: 'Sign in', ar: 'تسجيل الدخول' },
  { robots: { index: false, follow: false } },
);

const UNCONFIGURED: Words = {
  en: 'Sign-in is not set up on this server yet.',
  ar: 'تسجيل الدخول غير مفعّل على هذا الخادم بعد.',
};

const ERRORS: Readonly<Record<string, Words>> = {
  cancelled: {
    en: 'Sign-in was cancelled. Choose your Google account to continue.',
    ar: 'أُلغي تسجيل الدخول. اختر حسابك على Google للمتابعة.',
  },
  expired: {
    en: 'That sign-in took too long or was opened in another tab. Please try again.',
    ar: 'استغرق تسجيل الدخول وقتًا طويلًا أو فُتح في تبويب آخر. حاول مرة أخرى.',
  },
  google: {
    en: 'Google could not sign you in just now. Please try again.',
    ar: 'تعذّر على Google تسجيل دخولك الآن. حاول مرة أخرى.',
  },
  unverified: {
    en: 'That Google account’s email is not verified yet. Verify it with Google, or use another account.',
    ar: 'لم يُوثَّق بريد حساب Google هذا بعد. وثّقه لدى Google أو استخدم حسابًا آخر.',
  },
  unconfigured: UNCONFIGURED,
};

/** The official multicolour "G" (Google's sign-in branding guidelines). */
function GoogleMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" width="20" height="20">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

/** What a code was sent for, when someone left for their inbox and came back. */
const awaiting = async () => {
  const token = (await cookies()).get(CODE_COOKIE)?.value;
  return token ? awaitedCode((await getPlatform()).db, token, Date.now()) : undefined;
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const [{ next: rawNext, error }, user] = await Promise.all([searchParams, currentUser()]);
  const next = safeNext(rawNext);
  // Signed in by this page's own form a moment ago: it shows that first, then moves on.
  if (user && !(await headers()).has('next-action')) redirect(next);
  const byEmail = emailFromEnv() !== undefined;
  // An error is about Google: show that way in again.
  const awaited = byEmail && !error ? await awaiting() : undefined;
  const message = error ? ERRORS[error] : undefined;
  const creating = next === '/checkout';
  const google = googleConfig() && (
    // A plain link, not <Link>: starting sign-in sets a cookie and must never be prefetched.
    <a className={checkout['google']} href={`/auth/google?next=${encodeURIComponent(next)}`}>
      <GoogleMark />
      <span>
        <T en="Continue with Google" ar="المتابعة عبر Google" />
      </span>
    </a>
  );

  return (
    <div className={styles['studio']}>
      <StudioHeader />
      <main className={styles['welcome']}>
        {creating && <Progress current={0} />}
        <h1 className={styles['welcomeTitle']}>
          {creating ? (
            <T en="Sign in to begin" ar="سجّل الدخول لتبدأ" />
          ) : (
            <T en="Sign in" ar="تسجيل الدخول" />
          )}
        </h1>
        <p className={styles['lead']}>
          {creating ? (
            <T
              en="Your account keeps your invitation safe, so you can come back to it any time."
              ar="حسابك يحفظ دعوتك، لتعود إليها متى شئت."
            />
          ) : (
            <T
              en="Sign in to see and edit your invitations."
              ar="سجّل الدخول لترى دعواتك وتعدّلها."
            />
          )}
        </p>
        <div className={`${styles['card']} ${checkout['signInCard']}`}>
          {message && (
            <p className={styles['error']} role="alert">
              <T {...message} />
            </p>
          )}
          {byEmail ? (
            <EmailSignIn
              next={next}
              initial={awaited ? { step: 'code', ...awaited } : { step: 'email' }}
            >
              {google}
            </EmailSignIn>
          ) : (
            (google ??
            (!message && (
              <p className={styles['error']} role="alert">
                <T {...UNCONFIGURED} />
              </p>
            )))
          )}
          <p className={`${styles['hint']} ${checkout['privacy']}`}>
            <T en="We only use this for your account." ar="نستخدم هذا لحسابك فقط." />{' '}
            <Link href="/privacy">
              <T en="Privacy" ar="الخصوصية" />
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}
