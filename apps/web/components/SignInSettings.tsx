'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import { forgetDeviceAction, signOutEverywhereAction } from '@/app/(site)/create/actions';
import { useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import editor from './editor/Editor.module.css';
import styles from './SignInSettings.module.css';

type Leaving = 'here' | 'everywhere';

/** Where the account is signed in: forget this device, or end every sign-in after losing one. */
export function SignInSettings({
  until,
}: {
  /** The last day this device signs in without a code, when it is remembered. */
  readonly until?: Words;
}) {
  const say = useSay();
  const [pending, start] = useTransition();
  const [leaving, setLeaving] = useState<Leaving>('everywhere');
  const [failed, setFailed] = useState(false);

  const leave = (which: Leaving) => {
    if (pending) return;
    setLeaving(which);
    setFailed(false);
    start(async () => {
      try {
        await (which === 'here' ? forgetDeviceAction() : signOutEverywhereAction());
      } catch (error) {
        // Going to the next page is how a signed-out answer arrives.
        unstable_rethrow(error);
        setFailed(true);
      }
    });
  };

  const button = (which: Leaving, label: Words) => (
    <button
      type="button"
      className={editor['textButton']}
      aria-disabled={pending}
      onClick={() => {
        leave(which);
      }}
    >
      {pending && leaving === which
        ? say({ en: 'Signing out…', ar: 'جارٍ تسجيل الخروج…' })
        : say(label)}
    </button>
  );

  return (
    <section className={styles['root']} aria-labelledby="sign-in-settings">
      <h2 id="sign-in-settings" className={styles['title']}>
        {say({ en: 'Signing in', ar: 'تسجيل الدخول' })}
      </h2>
      {until && (
        <div className={styles['row']}>
          <p>
            {say({
              en: `You can sign in on this device without a code until ${until.en}.`,
              ar: `يمكنك تسجيل الدخول من هذا الجهاز دون رمز حتى ${until.ar}.`,
            })}
          </p>
          {button('here', {
            en: 'Sign out and forget this device',
            ar: 'تسجيل الخروج وإلغاء تذكّر الجهاز',
          })}
        </div>
      )}
      <div className={styles['row']}>
        <p>
          {say({
            en: 'Lost a device, or used one that isn’t yours?',
            ar: 'هل فقدت جهازك أو سجّلت الدخول من جهاز آخر؟',
          })}
        </p>
        {button('everywhere', { en: 'Sign out everywhere', ar: 'تسجيل الخروج من جميع الأجهزة' })}
      </div>
      {failed && (
        <p className={editor['error']} role="alert">
          {say({
            en: 'We couldn’t sign you out. Check your connection and try again.',
            ar: 'تعذّر تسجيل الخروج. تحقّق من اتصالك وحاول مجددًا.',
          })}
        </p>
      )}
    </section>
  );
}
