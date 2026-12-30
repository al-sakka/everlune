'use client';

import { useRouter } from 'next/navigation';
import { type ReactNode, useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';
import { type EmailSignInState, emailSignInAction } from '@/app/(site)/sign-in/actions';
import { REMEMBER_DAYS } from '@/lib/remember-days';
import editor from '../editor/Editor.module.css';
import { MailIcon } from '../icons';
import { CodeField } from './CodeField';
import styles from './EmailSignIn.module.css';

/** Seconds before asking for another code: the first one is usually still on its way. */
const WAIT_S = 30;
/** Long enough for the moon to rise (EmailSignIn.module.css), or to read that they are in. */
const MOONRISE_MS = 2100;
const STILL_MS = 900;

function Submit({
  intent,
  className,
  busy,
  disabled = false,
  children,
}: {
  readonly intent: 'send' | 'verify' | 'restart';
  readonly className: string | undefined;
  /** Shown while this button's request is under way. */
  readonly busy?: string;
  readonly disabled?: boolean;
  readonly children: ReactNode;
}) {
  const { pending, data } = useFormStatus();
  return (
    <button
      type="submit"
      name="intent"
      value={intent}
      className={className}
      disabled={disabled || pending}
      formNoValidate={intent !== 'send'}
    >
      {busy && pending && data.get('intent') === intent ? busy : children}
    </button>
  );
}

/** Asking again, once the first email has had time to arrive. */
function SendAgain({ wait }: { readonly wait: boolean }) {
  const [left, setLeft] = useState(wait ? WAIT_S : 0);
  useEffect(() => {
    if (left === 0) return;
    const timer = setTimeout(() => {
      setLeft(left - 1);
    }, 1000);
    return () => {
      clearTimeout(timer);
    };
  }, [left]);
  return (
    <Submit intent="send" className={editor['textButton']} busy="Sending…" disabled={left > 0}>
      {left > 0 ? `Send a new code in ${left} s` : 'Send a new code'}
    </Submit>
  );
}

/** The squares: glinting while the code is on its way, whichever button is still for later. */
function Answer({
  field,
  state,
  complete,
}: {
  readonly field: React.RefObject<HTMLInputElement | null>;
  readonly state: Extract<EmailSignInState, { step: 'code' }>;
  readonly complete: () => void;
}) {
  const { pending, data } = useFormStatus();
  const checking = pending && data.get('intent') === 'verify';
  const look = state.goTo
    ? 'right'
    : checking
      ? 'checking'
      : state.error && !state.keep
        ? 'wrong'
        : 'ready';
  return (
    <CodeField
      id="sign-in-code"
      field={field}
      state={look}
      onComplete={complete}
      {...(state.error ? { 'aria-invalid': true, 'aria-describedby': 'sign-in-error' } : {})}
    />
  );
}

/**
 * Signing in with a code sent by email: the address, then the six digits. `children` is the other
 * way in, which steps aside while a code is awaited.
 */
export function EmailSignIn({
  next,
  initial,
  children,
}: {
  readonly next: string;
  readonly initial: EmailSignInState;
  readonly children?: ReactNode;
}) {
  const router = useRouter();
  const [first] = useState(initial);
  const [state, action] = useActionState(emailSignInAction.bind(null, next), first);
  // Counts the answers that start again with empty squares. The right code stays in its squares
  // too: they are what becomes the moon.
  const [seen, setSeen] = useState({ state, count: 0 });
  if (seen.state !== state) {
    const stays = state.step === 'code' && (state.keep === true || state.goTo !== undefined);
    setSeen({ state, count: stays ? seen.count : seen.count + 1 });
  }
  const field = useRef<HTMLInputElement>(null);
  const verify = useRef<HTMLDivElement>(null);
  const goTo = state.step === 'code' ? state.goTo : undefined;

  // Every answer leaves something to type; not on arrival, which would open a phone's keyboard.
  useEffect(() => {
    if (state !== first && !goTo) field.current?.focus();
  }, [state, first, goTo]);

  useEffect(() => {
    if (!goTo) return;
    // The phone's keyboard makes room for the moon, and the next page loads behind it.
    field.current?.blur();
    router.prefetch(goTo);
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const timer = setTimeout(
      () => {
        router.replace(goTo);
      },
      still ? STILL_MS : MOONRISE_MS,
    );
    return () => {
      clearTimeout(timer);
    };
  }, [goTo, router]);

  const error = state.error && (
    <p id="sign-in-error" className={editor['error']} role="alert">
      {state.error}
    </p>
  );

  if (state.step === 'email') {
    return (
      <>
        {children}
        {children && <p className={styles['or']}>or</p>}
        <form key="email" action={action} className={styles['form']}>
          <div className={editor['field']} data-invalid={state.error ? '' : undefined}>
            <label className={editor['label']} htmlFor="sign-in-email">
              Email address
            </label>
            <input
              ref={field}
              id="sign-in-email"
              className={editor['input']}
              type="email"
              name="email"
              autoComplete="email"
              maxLength={254}
              required
              defaultValue={state.email}
              {...(state.error
                ? { 'aria-invalid': true, 'aria-describedby': 'sign-in-error' }
                : {})}
            />
            {error}
          </div>
          <label className={styles['remember']}>
            <input
              type="checkbox"
              name="remember"
              defaultChecked={state.remember ?? false}
              aria-describedby="sign-in-remember"
            />
            <span>
              Remember this device
              <span id="sign-in-remember" className={editor['hint']}>
                No code needed here for {REMEMBER_DAYS} days. Leave it off on a shared device.
              </span>
            </span>
          </label>
          <Submit intent="send" className={editor['primary']} busy="One moment…">
            <MailIcon />
            Email me a code
          </Submit>
        </form>
      </>
    );
  }

  const over = goTo ? '' : undefined;
  return (
    <form key="code" action={action} className={styles['codeForm']}>
      <div role="status">
        <h2 className={styles['title']}>{goTo ? 'You’re in' : 'Check your email'}</h2>
        <p className={styles['sentTo']}>
          {goTo ? 'Signed in as ' : state.again ? 'We sent a new code to ' : 'We sent a code to '}
          <strong>{state.email}</strong>
        </p>
      </div>
      <div className={styles['answer']} data-over={over}>
        <label className={styles['label']} htmlFor="sign-in-code">
          Your six-digit code
        </label>
        <Answer
          key={seen.count}
          field={field}
          state={state}
          complete={() => {
            const button = verify.current?.querySelector('button');
            button?.form?.requestSubmit(button);
          }}
        />
        {error}
      </div>
      <div className={styles['rest']} data-over={over}>
        <div ref={verify} className={styles['verify']}>
          <Submit intent="verify" className={editor['primary']} busy="Checking your code…">
            Sign in
          </Submit>
        </div>
        <p className={editor['hint']}>
          It works for 10 minutes. Nothing yet? Look in your spam folder too.
        </p>
        <div className={styles['actions']}>
          <SendAgain key={state.sentAt ?? 'shown'} wait={state.sentAt !== undefined} />
          <Submit intent="restart" className={editor['textButton']}>
            Use a different email
          </Submit>
        </div>
      </div>
    </form>
  );
}
