'use client';

import { unstable_rethrow } from 'next/navigation';
import { useState, useTransition } from 'react';
import { forgetDeviceAction, signOutEverywhereAction } from '@/app/(site)/create/actions';
import editor from './editor/Editor.module.css';
import styles from './SignInSettings.module.css';

type Leaving = 'here' | 'everywhere';

/** Where the account is signed in: forget this device, or end every sign-in after losing one. */
export function SignInSettings({
  until,
}: {
  /** The last day this device signs in without a code, when it is remembered. */
  readonly until?: string;
}) {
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

  const button = (which: Leaving, label: string) => (
    <button
      type="button"
      className={editor['textButton']}
      aria-disabled={pending}
      onClick={() => {
        leave(which);
      }}
    >
      {pending && leaving === which ? 'Signing out…' : label}
    </button>
  );

  return (
    <section className={styles['root']} aria-labelledby="sign-in-settings">
      <h2 id="sign-in-settings" className={styles['title']}>
        Signing in
      </h2>
      {until && (
        <div className={styles['row']}>
          <p>This device is remembered: no code needed until {until}.</p>
          {button('here', 'Sign out and forget this device')}
        </div>
      )}
      <div className={styles['row']}>
        <p>Lost a device, or used one that isn’t yours?</p>
        {button('everywhere', 'Sign out everywhere')}
      </div>
      {failed && (
        <p className={editor['error']} role="alert">
          We couldn’t sign you out. Check your connection and try again.
        </p>
      )}
    </section>
  );
}
