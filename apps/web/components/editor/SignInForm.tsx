'use client';

import { useEffect, useId, useRef, useState } from 'react';

type Submit = { preventDefault: () => void };
import { requestCodeAction, verifyCodeAction } from '@/app/(site)/create/actions';
import styles from './Editor.module.css';

/**
 * Passwordless sign-in: email → six-digit code. Used before publishing (so the couple can
 * come back to edit) and on the account page.
 */
export function SignInForm({
  onSignedIn,
  localOutbox,
  submitLabel = 'Email me a code',
}: {
  readonly onSignedIn: (email: string) => void;
  readonly localOutbox: boolean;
  readonly submitLabel?: string;
}) {
  const [stage, setStage] = useState<'email' | 'code'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const codeInput = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => {
      setWait((seconds) => seconds - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [wait]);

  useEffect(() => {
    if (stage === 'code') codeInput.current?.focus();
  }, [stage]);

  const send = async (event?: Submit) => {
    event?.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = await requestCodeAction(email).catch(() => ({
      ok: false as const,
      message: 'We could not reach the server. Check your connection and try again.',
    }));
    setBusy(false);
    if (!result.ok) {
      setMessage(result.message);
      return;
    }
    setStage('code');
    setCode('');
    setWait(30);
  };

  const verify = async (event?: Submit) => {
    event?.preventDefault();
    setBusy(true);
    setMessage(null);
    const result = await verifyCodeAction(email, code).catch(() => ({
      ok: false as const,
      message: 'We could not reach the server. Check your connection and try again.',
    }));
    setBusy(false);
    if (result.ok) onSignedIn(result.email);
    else setMessage(result.message);
  };

  if (stage === 'email') {
    return (
      <form className={styles['signIn']} onSubmit={(event) => void send(event)} noValidate>
        <label className={styles['label']} htmlFor={`${id}-email`}>
          Your email
        </label>
        <p className={styles['hint']} id={`${id}-email-hint`}>
          We will email you a code. No password needed: use the same email to come back and edit.
        </p>
        <div className={styles['inline']}>
          <input
            id={`${id}-email`}
            className={styles['input']}
            type="email"
            inputMode="email"
            autoComplete="email"
            required
            value={email}
            aria-describedby={`${id}-email-hint${message ? ` ${id}-message` : ''}`}
            aria-invalid={message ? true : undefined}
            onChange={(event) => {
              setEmail(event.target.value);
            }}
          />
          <button type="submit" className={styles['primary']} disabled={busy || !email.trim()}>
            {busy ? 'Sending…' : submitLabel}
          </button>
        </div>
        {message && (
          <p id={`${id}-message`} className={styles['error']} role="alert">
            {message}
          </p>
        )}
      </form>
    );
  }

  return (
    <form className={styles['signIn']} onSubmit={(event) => void verify(event)} noValidate>
      <label className={styles['label']} htmlFor={`${id}-code`}>
        Enter the code we sent to {email}
      </label>
      {localOutbox && (
        <p className={styles['hint']}>
          Local development: the code is printed in the server terminal.
        </p>
      )}
      <div className={styles['inline']}>
        <input
          ref={codeInput}
          id={`${id}-code`}
          className={`${styles['input']} ${styles['code']}`}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]*"
          maxLength={6}
          required
          value={code}
          aria-describedby={message ? `${id}-message` : undefined}
          aria-invalid={message ? true : undefined}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, '').slice(0, 6);
            setCode(digits);
          }}
        />
        <button type="submit" className={styles['primary']} disabled={busy || code.length !== 6}>
          {busy ? 'Checking…' : 'Continue'}
        </button>
      </div>
      {message && (
        <p id={`${id}-message`} className={styles['error']} role="alert">
          {message}
        </p>
      )}
      <p className={styles['hint']}>
        <button
          type="button"
          className={styles['textButton']}
          disabled={wait > 0 || busy}
          onClick={() => void send()}
        >
          {wait > 0 ? `Send a new code in ${wait}s` : 'Send a new code'}
        </button>
        {' · '}
        <button
          type="button"
          className={styles['textButton']}
          onClick={() => {
            setStage('email');
          }}
        >
          Use a different email
        </button>
      </p>
    </form>
  );
}
