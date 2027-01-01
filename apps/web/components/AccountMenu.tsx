'use client';

import Link from 'next/link';
import { unstable_rethrow } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { useSay } from '@/components/language/LanguageProvider';
import { signOutAction, signOutHereAction } from '@/app/(site)/create/actions';
import styles from './AccountMenu.module.css';
import { SignedOutToast } from './SignedOutToast';

interface AccountMenuProps {
  readonly className?: string | undefined;
  /** `quiet`: plain text in the homepage's header, which folds sooner. */
  readonly look?: 'pills' | 'quiet';
  /** Whose account it is, on hover. */
  readonly email?: string;
  /** Signing out alone, on the page of invitations itself. */
  readonly signOutOnly?: boolean;
  /** Runs before signing out, which waits for the visitor when it resolves to false. */
  readonly before?: () => Promise<boolean>;
  readonly signOut?: () => Promise<void>;
}

/** Whether this page load has asked the server, which also keeps them signed in for longer. */
let asked = false;

const askSession = () => {
  asked = true;
  return fetch('/api/session');
};

type Problem = 'unsaved' | 'offline';

/**
 * A signed-in visitor's way to their invitations, and out. Two buttons in a wide header; on
 * phones one, which opens both in words, so neither is a guess.
 */
export function AccountMenu({
  className,
  look = 'pills',
  email,
  signOutOnly = false,
  before,
  signOut = signOutAction,
}: AccountMenuProps) {
  const say = useSay();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);
  const retry = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [leaving, startLeaving] = useTransition();
  const shown = open || problem !== null;

  useEffect(() => {
    if (!asked) askSession().catch(() => undefined);
  }, []);

  useEffect(() => {
    if (problem) retry.current?.focus();
  }, [problem]);

  // A tap elsewhere or Escape closes it, as people expect of a menu.
  useEffect(() => {
    if (!shown) return;
    const close = () => {
      setOpen(false);
      setProblem(null);
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      close();
      toggle.current?.focus();
    };
    // Tabbing past the last item leaves the menu.
    const onFocus = (event: FocusEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener('focusin', onFocus);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('focusin', onFocus);
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [shown]);

  const leave = (anyway = false) => {
    setProblem(null);
    startLeaving(async () => {
      if (!anyway && before && !(await before())) {
        setOpen(false);
        setProblem('unsaved');
        return;
      }
      try {
        await signOut();
      } catch (error) {
        // Going to the next page is how a signed-out answer arrives.
        unstable_rethrow(error);
        setOpen(false);
        setProblem('offline');
      }
    });
  };

  return (
    <div
      ref={root}
      className={className ? `${styles['root']} ${className}` : styles['root']}
      data-look={look}
    >
      {!signOutOnly && (
        <button
          ref={toggle}
          type="button"
          className={styles['toggle']}
          aria-label={say({ en: 'Your account', ar: 'حسابك' })}
          aria-expanded={open}
          aria-controls={`${id}-items`}
          onClick={() => {
            setProblem(null);
            setOpen(!open);
          }}
        >
          <PersonIcon />
        </button>
      )}
      <div
        id={`${id}-items`}
        className={styles['items']}
        data-open={open || undefined}
        data-single={signOutOnly || undefined}
      >
        {!signOutOnly && (
          <Link href="/account" className={styles['item']} title={email} prefetch={false}>
            <PersonIcon />
            {say({ en: 'My invitations', ar: 'دعواتي' })}
          </Link>
        )}
        <button
          type="button"
          className={styles['item']}
          aria-disabled={leaving || undefined}
          onClick={() => {
            if (!leaving) leave();
          }}
        >
          <LeaveIcon />
          {leaving
            ? say({ en: 'Signing out…', ar: 'جارٍ تسجيل الخروج…' })
            : say({ en: 'Sign out', ar: 'تسجيل الخروج' })}
        </button>
      </div>
      {problem && (
        <div className={styles['problem']} role="alert">
          <p>
            {problem === 'unsaved'
              ? say({
                  en: 'Your last change hasn’t saved yet, so you’re still signed in.',
                  ar: 'لم يُحفظ تعديلك الأخير بعد، لذا ما زلت مسجّل الدخول.',
                })
              : say({
                  en: 'We couldn’t sign you out. Check your connection and try again.',
                  ar: 'تعذّر تسجيل الخروج. تحقّق من اتصالك وحاول مجددًا.',
                })}
          </p>
          <div className={styles['answers']}>
            <button
              ref={retry}
              type="button"
              className={styles['item']}
              onClick={() => {
                leave();
              }}
            >
              {say({ en: 'Try again', ar: 'حاول مجددًا' })}
            </button>
            {problem === 'unsaved' && (
              <button
                type="button"
                className={styles['item']}
                onClick={() => {
                  leave(true);
                }}
              >
                {say({ en: 'Sign out without saving', ar: 'الخروج دون حفظ' })}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/** The last answer, so moving between pages does not make the menu blink. */
let known = false;

/** For static pages, which are built once for everyone: asks, and shows nothing when signed out. */
export function AccountMenuIfSignedIn(props: Pick<AccountMenuProps, 'className' | 'look'>) {
  const [state, setState] = useState<'in' | 'out' | 'left'>(known ? 'in' : 'out');
  useEffect(() => {
    let gone = false;
    askSession()
      .then((response) => response.json() as Promise<{ signedIn: boolean }>)
      .then((session) => {
        known = session.signedIn;
        if (!gone) setState(known ? 'in' : 'out');
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);
  if (state === 'left') return <SignedOutToast />;
  if (state === 'out') return null;
  return (
    <AccountMenu
      {...props}
      signOut={async () => {
        await signOutHereAction();
        known = false;
        // The menu leaves: the keyboard goes back to the start of the header.
        document.querySelector<HTMLElement>('header a')?.focus({ preventScroll: true });
        setState('left');
      }}
    />
  );
}

function PersonIcon() {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16">
      <circle cx="10" cy="7" r="3.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <path
        d="M3.5 17c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

function LeaveIcon() {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox="0 0 20 20"
      width="16"
      height="16"
      className={styles['leaveIcon']}
    >
      <path
        d="M8 3.5H4.5v13H8M8.5 10h8M13.5 7l3 3-3 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
