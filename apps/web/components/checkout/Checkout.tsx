'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { startCheckoutAction } from '@/app/(site)/create/actions';
import { money } from '@/lib/money';
import type { CardForm, CheckoutSession, Price } from '@/lib/server/checkout';
import editor from '@/components/editor/Editor.module.css';
import styles from './Checkout.module.css';
import { InstaPay } from './InstaPay';

const ELEMENT_ID = 'paymob-pixel';

type Paying = Extract<CheckoutSession, { kind: 'pay' }>;
type Free = Extract<CheckoutSession, { kind: 'free' }>;
type Failure = Extract<CheckoutSession, { ok: false }>['reason'];

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly session: Paying | Free }
  | { readonly kind: 'error'; readonly message: string };

/** What the couple sees while the payment is confirmed. */
type Phase = 'paying' | 'confirming' | 'slow' | 'paid';

const MESSAGES: Record<Failure, string> = {
  unconfigured: 'Payments are not set up on this server yet.',
  busy: 'Too many payment attempts. Please wait a little and try again.',
  error: 'We could not open the payment just now. Please try again.',
  'invalid-code': 'That code is not valid. Check it and try again.',
  'used-code': 'That code has already been used as many times as it allows.',
  'too-many-codes': 'Too many codes tried. Please wait a while before trying another.',
};

const OFFLINE = 'We could not reach the server. Check your connection and try again.';

const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone;

/** Pixel reports a failed attempt itself; only a success moves on to confirming. */
const failed = (response: unknown): boolean => {
  if (typeof response !== 'object' || response === null) return false;
  const value = response as { success?: unknown; data?: { success?: unknown } };
  return value.success === false || value.data?.success === false;
};

/**
 * The payment page's interactive part: the order summary (with an optional referral code) and
 * the ways to pay: Paymob's Pixel (card fields, Apple Pay and Google Pay) and InstaPay. Prices
 * always come from the server.
 */
export function Checkout({
  item,
  included,
  listPrice,
  email,
}: {
  readonly item: string;
  readonly included: readonly { readonly title: string; readonly text: string }[];
  readonly listPrice: Price;
  readonly email: string;
}) {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const started = useRef(false);
  /** An InstaPay transfer is being checked: its price stays as it is. */
  const [checking, setChecking] = useState(false);

  // Open (or resume) the payment session once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startCheckoutAction(timeZone())
      .then((session) => {
        setState(
          session.ok
            ? { kind: 'ready', session }
            : { kind: 'error', message: MESSAGES[session.reason] },
        );
      })
      .catch(() => {
        setState({ kind: 'error', message: OFFLINE });
      });
  }, []);

  const session = state.kind === 'ready' ? state.session : null;
  const price = session?.price ?? listPrice;

  /** Applies a code ('' removes it). Returns an error message, or null when it worked. */
  const applyCode = async (code: string): Promise<string | null> => {
    try {
      const next = await startCheckoutAction(timeZone(), code);
      if (!next.ok) return MESSAGES[next.reason];
      setState({ kind: 'ready', session: next });
      return null;
    } catch {
      return OFFLINE;
    }
  };

  return (
    <>
      <section className={`${editor['card']} ${styles['summary']}`} aria-labelledby="order">
        <div className={styles['line']}>
          <h2 id="order" className={styles['item']}>
            {item}
          </h2>
          <p className={styles['price']}>{money(price.list, price.currency)}</p>
        </div>
        <ul className={styles['included']}>
          {included.map(({ title, text }) => (
            <li key={title}>
              <strong>{title}</strong>
              {text}
            </li>
          ))}
        </ul>
        <Referral price={price} disabled={!session || checking} onApply={applyCode} />
        <div className={`${styles['line']} ${styles['total']}`}>
          <span>Total</span>
          <span aria-live="polite">{money(price.total, price.currency)}</span>
        </div>
      </section>

      <section aria-label="Pay" className={styles['paySection']}>
        {state.kind === 'error' ? (
          <div className={styles['payCard']}>
            <p className={editor['error']} role="alert">
              {state.message}
            </p>
            <button
              type="button"
              className={editor['primary']}
              onClick={() => {
                window.location.reload();
              }}
            >
              Try again
            </button>
          </div>
        ) : session?.kind === 'free' ? (
          <div className={`${styles['payCard']} ${styles['freeCard']}`}>
            <p className={styles['status']}>
              Your code covers the full price. Your invitation is ready to create.
            </p>
            <Link className={editor['primary']} href={`/create/${session.invitationId}`}>
              Create my invitation
            </Link>
          </div>
        ) : session?.kind === 'pay' ? (
          // A new order (another code) is a new payment: start the form afresh.
          <Ways
            key={session.orderId}
            session={session}
            email={email}
            checking={checking}
            onChecking={setChecking}
          />
        ) : (
          <div className={styles['payCard']} aria-busy="true">
            <p className={styles['status']} role="status">
              Loading secure payment…
            </p>
            <Skeleton />
          </div>
        )}
      </section>
    </>
  );
}

/** Card or InstaPay, when both are offered. */
function Ways({
  session: { orderId, price, card, instapay },
  email,
  checking,
  onChecking,
}: {
  readonly session: Paying;
  readonly email: string;
  readonly checking: boolean;
  readonly onChecking: (checking: boolean) => void;
}) {
  const [way, setWay] = useState<'card' | 'instapay'>(
    card && !instapay?.claim ? 'card' : 'instapay',
  );
  const name = useId();
  if (!instapay) return card && <PaymentForm orderId={orderId} card={card} />;
  return (
    <>
      {card && !checking && (
        <fieldset className={styles['ways']}>
          <legend className={editor['label']}>How would you like to pay?</legend>
          {(['card', 'instapay'] as const).map((value) => (
            <label key={value} className={styles['way']}>
              <input
                type="radio"
                name={name}
                checked={way === value}
                onChange={() => {
                  setWay(value);
                }}
              />
              {value === 'instapay'
                ? 'InstaPay'
                : card.methods.includes('apple-pay')
                  ? 'Card or Apple Pay'
                  : 'Card'}
            </label>
          ))}
        </fieldset>
      )}
      {card && way === 'card' ? (
        <PaymentForm orderId={orderId} card={card} />
      ) : (
        <InstaPay
          orderId={orderId}
          price={price}
          offer={instapay}
          email={email}
          chosen={card !== null}
          onChecking={onChecking}
        />
      )}
    </>
  );
}

function Skeleton() {
  return (
    <div className={styles['skeleton']} aria-hidden="true">
      <span />
      <span />
      <span />
    </div>
  );
}

/** "Have a referral code?": apply a code, or remove the applied one. */
function Referral({
  price,
  disabled,
  onApply,
}: {
  readonly price: Price;
  readonly disabled: boolean;
  readonly onApply: (code: string) => Promise<string | null>;
}) {
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const id = useId();

  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);

  const run = async (value: string) => {
    setBusy(true);
    setError(null);
    const problem = await onApply(value);
    setBusy(false);
    if (problem) {
      setError(problem);
      return;
    }
    setOpen(false);
    setCode('');
  };

  if (price.referral) {
    return (
      <div className={styles['line']}>
        <span className={styles['discount']}>
          Referral code <strong>{price.referral.code}</strong> ({price.referral.percent}% off)
          <button
            type="button"
            className={editor['textButton']}
            disabled={busy || disabled}
            onClick={() => void run('')}
          >
            Remove
          </button>
        </span>
        <span className={styles['amount']}>−{money(price.list - price.total, price.currency)}</span>
        {error && (
          <p className={editor['error']} role="alert">
            {error}
          </p>
        )}
      </div>
    );
  }

  if (!open) {
    return (
      <button
        type="button"
        className={`${editor['textButton']} ${styles['referralToggle']}`}
        disabled={disabled}
        onClick={() => {
          setOpen(true);
        }}
      >
        Have a referral code?
      </button>
    );
  }

  return (
    <form
      className={styles['referral']}
      onSubmit={(event) => {
        event.preventDefault();
        if (code.trim()) void run(code);
      }}
    >
      <label className={editor['label']} htmlFor={`${id}-code`}>
        Referral code
      </label>
      <div className={styles['referralRow']}>
        <input
          ref={input}
          id={`${id}-code`}
          className={`${editor['input']} ${styles['referralInput']}`}
          value={code}
          onChange={(event) => {
            setCode(event.target.value);
            setError(null);
          }}
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          maxLength={32}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
        />
        <button
          type="submit"
          className={editor['secondary']}
          disabled={busy || disabled || !code.trim()}
        >
          {busy ? 'Checking…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className={editor['error']} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}

/**
 * Paymob's Pixel on our page. Card details go straight from the browser to Paymob. The form then
 * waits for the server to confirm the payment (Paymob's signed notification) and opens the new
 * invitation in the editor.
 */
function PaymentForm({ orderId, card }: { readonly orderId: string; readonly card: CardForm }) {
  const [phase, setPhase] = useState<Phase>('paying');
  const [formReady, setFormReady] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const phaseRef = useRef<Phase>('paying');

  const moveTo = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  // Render Paymob's form into the container.
  useEffect(() => {
    // An object, so the async work below sees the cleanup's change.
    const run = { cancelled: false };
    const container = document.getElementById(ELEMENT_ID);
    void (async () => {
      try {
        await import('paymob-pixel');
        if (run.cancelled || !container || !window.Pixel) return;
        container.replaceChildren();
        new window.Pixel({
          publicKey: card.publicKey,
          clientSecret: card.clientSecret,
          paymentMethods: [...card.methods],
          elementId: ELEMENT_ID,
          showSaveCard: false,
          forceSaveCard: false,
          afterPaymentComplete: (response) => {
            if (!failed(response)) moveTo('confirming');
          },
          customStyle: {
            Font_Family: 'inherit',
            // --site-accent (app/brand.css): Paymob's form takes plain colours only.
            Color_Primary: '#7a1f47',
            Color_Border_Payment_Button: '#7a1f47',
            Text_Color_For_Payment_Button: '#ffffff',
            Radius_Border: '12',
            Width_of_Container: '100%',
          },
        });
        setFormReady(true);
      } catch {
        if (!run.cancelled) setLoadError(true);
      }
    })();
    return () => {
      run.cancelled = true;
      container?.replaceChildren();
    };
  }, [card]);

  // Wait for the server to confirm the payment: gently while the form is open, quickly once
  // Paymob says it went through.
  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let confirmingSince = 0;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(
            `/api/checkout/status?order=${encodeURIComponent(orderId)}`,
            { cache: 'no-store' },
          );
          if (response.status === 401) {
            window.location.assign('/sign-in?next=/checkout');
            return;
          }
          const body = (await response.json()) as { status?: string; invitationId?: string };
          if (body.status === 'paid' && body.invitationId) {
            moveTo('paid');
            window.location.replace(`/create/${body.invitationId}`);
            return;
          }
        } catch {
          // Offline for a moment: keep trying.
        }
      }
      if (phaseRef.current !== 'paying') {
        confirmingSince ||= Date.now();
        if (phaseRef.current === 'confirming' && Date.now() - confirmingSince > 45_000) {
          moveTo('slow');
        }
      }
      if (!stopped) {
        timer = setTimeout(() => void tick(), phaseRef.current === 'paying' ? 4000 : 1500);
      }
    };
    timer = setTimeout(() => void tick(), 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [orderId]);

  if (loadError) {
    return (
      <div className={styles['payCard']}>
        <p className={editor['error']} role="alert">
          The payment form could not load. Check your connection and try again.
        </p>
        <button
          type="button"
          className={editor['primary']}
          onClick={() => {
            window.location.reload();
          }}
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className={styles['payCard']} aria-busy={!formReady || phase !== 'paying'}>
      <p className={styles['status']} role="status" aria-live="polite">
        {phase === 'confirming' && 'Payment received. Confirming it with the bank…'}
        {phase === 'slow' &&
          'Confirming is taking longer than usual. You do not need to pay again: this page updates by itself, and your invitation will also appear in My invitations.'}
        {phase === 'paid' && 'Payment confirmed. Opening your invitation…'}
        {phase === 'paying' && !formReady && 'Loading secure payment…'}
      </p>
      {phase === 'paying' && !formReady && <Skeleton />}
      <div id={ELEMENT_ID} className={styles['pixel']} />
    </div>
  );
}
