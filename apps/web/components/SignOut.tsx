'use client';

import { useEffect, useState } from 'react';
import { signOutAction, signOutHereAction } from '@/app/(site)/create/actions';
import { SignedOutToast } from './SignedOutToast';

interface SignOutProps {
  /** On the form: its place in the header. */
  readonly className?: string | undefined;
  readonly buttonClassName: string | undefined;
  /** Hides the words where there is only room for the icon. */
  readonly labelClassName?: string | undefined;
}

function SignOutForm({
  className,
  buttonClassName,
  labelClassName,
  action,
}: SignOutProps & { readonly action: () => Promise<void> }) {
  return (
    <form action={action} className={className}>
      <button type="submit" className={buttonClassName} title="Sign out">
        <svg aria-hidden="true" focusable="false" viewBox="0 0 20 20" width="16" height="16">
          <path
            d="M8 3.5H4.5v13H8M8.5 10h8M13.5 7l3 3-3 3"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span className={labelClassName}>Sign out</span>
      </button>
    </form>
  );
}

/** For pages that know the visitor is signed in. */
export function SignOut({
  before,
  ...props
}: SignOutProps & {
  /** Runs first; signing out is called off when it resolves to false. */
  readonly before?: () => Promise<boolean>;
}) {
  return (
    <SignOutForm
      {...props}
      action={async () => {
        if (before && !(await before())) return;
        await signOutAction();
      }}
    />
  );
}

/** The last answer, so moving between pages does not make the button blink. */
let known = false;

/** For static pages, which are built once for everyone: asks, and shows nothing when signed out. */
export function SignOutIfSignedIn(props: SignOutProps) {
  const [signedIn, setSignedIn] = useState(known);
  const [left, setLeft] = useState(false);
  useEffect(() => {
    let gone = false;
    fetch('/api/session')
      .then((response) => response.json() as Promise<{ signedIn: boolean }>)
      .then((session) => {
        known = session.signedIn;
        if (!gone) setSignedIn(known);
      })
      .catch(() => undefined);
    return () => {
      gone = true;
    };
  }, []);
  if (left) return <SignedOutToast />;
  if (!signedIn) return null;
  return (
    <SignOutForm
      {...props}
      action={async () => {
        await signOutHereAction();
        known = false;
        setSignedIn(false);
        setLeft(true);
      }}
    />
  );
}
