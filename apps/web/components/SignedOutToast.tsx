'use client';

import { useEffect, useRef, useState } from 'react';
import { useSay } from './language/LanguageProvider';
import styles from './SignedOutToast.module.css';

const MESSAGE = {
  en: 'You’re signed out. See you soon.',
  ar: 'تم تسجيل خروجك. نراك قريبًا.',
};

/** Says goodbye for a few seconds after signing out, then leaves by itself. */
export function SignedOutToast() {
  const message = useSay()(MESSAGE);
  const toast = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  useEffect(() => {
    // A popover sits above everything, whichever header it was rendered in. Browsers without
    // them show it anyway.
    const element = toast.current;
    if (element && 'showPopover' in element && !element.matches(':popover-open')) {
      element.showPopover();
    }
    // Said once: reloading or sharing the address does not repeat it (app/(site)/create).
    const url = new URL(window.location.href);
    if (url.searchParams.has('signed-out')) {
      url.searchParams.delete('signed-out');
      window.history.replaceState(null, '', url);
    }
    // Screen readers announce what changes in a status, not what arrives with it.
    const timer = setTimeout(() => {
      setSpeaking(true);
    }, 150);
    return () => {
      clearTimeout(timer);
    };
  }, []);
  if (gone) return null;
  return (
    <div
      ref={toast}
      popover="manual"
      className={styles['toast']}
      onAnimationEnd={(event) => {
        if (event.target === event.currentTarget) setGone(true);
      }}
    >
      <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" className={styles['moon']}>
        <path d="M15.5 3.5a8.5 8.5 0 1 0 5 15.4A9.5 9.5 0 0 1 15.5 3.5Z" fill="currentColor" />
      </svg>
      <span aria-hidden="true">{message}</span>
      <span role="status" className={styles['said']}>
        {speaking && message}
      </span>
    </div>
  );
}
