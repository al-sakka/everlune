'use client';

import Link from 'next/link';
import { useEffect, useId, useRef, useState } from 'react';
import { startCheckoutAction } from '@/app/(site)/create/actions';
import { useLanguage, useSay } from '@/components/language/LanguageProvider';
import type { Words } from '@/lib/language';
import { money } from '@/lib/money';
import { OFFLINE } from '@/lib/offline';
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
  | { readonly kind: 'error'; readonly message: Words };

/** What the couple sees while the payment is confirmed. */
type Phase = 'paying' | 'confirming' | 'slow' | 'paid';

const MESSAGES: Record<Failure, Words> = {
  unconfigured: {
    en: 'Payments are not set up on this server yet.',
    ar: 'الدفع غير مفعّل على هذا الخادم بعد.',
  },
  busy: {
    en: 'Too many payment attempts. Please wait a little and try again.',
    ar: 'محاولات دفع كثيرة. انتظر قليلًا ثم حاول مرة أخرى.',
  },
  error: {
    en: 'We could not open the payment just now. Please try again.',
    ar: 'تعذّر فتح صفحة الدفع الآن. حاول مرة أخرى.',
  },
  'invalid-code': {
    en: 'That code is not valid. Check it and try again.',
    ar: 'هذا الكود غير صحيح. تحقق منه ثم حاول مرة أخرى.',
  },
  'used-code': {
    en: 'That code has already been used as many times as it allows.',
    ar: 'استُخدم هذا الكود بالعدد المسموح به من المرات.',
  },
  'too-many-codes': {
    en: 'Too many codes tried. Please wait a while before trying another.',
    ar: 'جرّبت أكوادًا كثيرة. انتظر قليلًا قبل تجربة كود آخر.',
  },
};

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
  readonly item: Words;
  readonly included: readonly { readonly title: Words; readonly text: Words }[];
  readonly listPrice: Price;
  readonly email: string;
}) {
  const say = useSay();
  const language = useLanguage();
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
  const applyCode = async (code: string): Promise<Words | null> => {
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
            {say(item)}
          </h2>
          <p className={styles['price']}>{money(price.list, price.currency, language)}</p>
        </div>
        <ul className={styles['included']}>
          {included.map(({ title, text }) => (
            <li key={title.en}>
              <strong>{say(title)}</strong>
              {say(text)}
            </li>
          ))}
        </ul>
        <Referral price={price} disabled={!session || checking} onApply={applyCode} />
        <div className={`${styles['line']} ${styles['total']}`}>
          <span>{say({ en: 'Total', ar: 'الإجمالي' })}</span>
          <span aria-live="polite">{money(price.total, price.currency, language)}</span>
        </div>
      </section>

      <section aria-label={say({ en: 'Pay', ar: 'الدفع' })} className={styles['paySection']}>
        {state.kind === 'error' ? (
          <div className={styles['payCard']}>
            <p className={editor['error']} role="alert">
              {say(state.message)}
            </p>
            <button
              type="button"
              className={editor['primary']}
              onClick={() => {
                window.location.reload();
              }}
            >
              {say({ en: 'Try again', ar: 'حاول مرة أخرى' })}
            </button>
          </div>
        ) : session?.kind === 'free' ? (
          <div className={`${styles['payCard']} ${styles['freeCard']}`}>
            <p className={styles['status']}>
              {say({
                en: 'Your code covers the full price. Your invitation is ready to create.',
                ar: 'الكود يغطي السعر كاملًا. دعوتك جاهزة للإنشاء.',
              })}
            </p>
            <Link className={editor['primary']} href={`/create/${session.invitationId}`}>
              {say({ en: 'Create my invitation', ar: 'أنشئ دعوتي' })}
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
              {say({ en: 'Loading secure payment…', ar: 'جارٍ تحميل الدفع الآمن…' })}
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
  const say = useSay();
  const [way, setWay] = useState<'card' | 'instapay'>(
    card && !instapay?.claim ? 'card' : 'instapay',
  );
  const name = useId();
  if (!instapay) return card && <PaymentForm orderId={orderId} card={card} />;
  return (
    <>
      {card && !checking && (
        <fieldset className={styles['ways']}>
          <legend className={editor['label']}>
            {say({ en: 'How would you like to pay?', ar: 'كيف تود الدفع؟' })}
          </legend>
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
                  ? say({ en: 'Card or Apple Pay', ar: 'بطاقة أو Apple Pay' })
                  : say({ en: 'Card', ar: 'بطاقة' })}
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
  readonly onApply: (code: string) => Promise<Words | null>;
}) {
  const say = useSay();
  const language = useLanguage();
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Words | null>(null);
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
          {say({ en: 'Referral code', ar: 'كود الإحالة' })} <strong>{price.referral.code}</strong>{' '}
          {say({
            en: `(${String(price.referral.percent)}% off)`,
            ar: `(خصم ${String(price.referral.percent)}%)`,
          })}
          <button
            type="button"
            className={editor['textButton']}
            disabled={busy || disabled}
            onClick={() => void run('')}
          >
            {say({ en: 'Remove', ar: 'إزالة' })}
          </button>
        </span>
        <span className={styles['amount']}>
          −{money(price.list - price.total, price.currency, language)}
        </span>
        {error && (
          <p className={editor['error']} role="alert">
            {say(error)}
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
        {say({ en: 'Have a referral code?', ar: 'لديك كود إحالة؟' })}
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
        {say({ en: 'Referral code', ar: 'كود الإحالة' })}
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
          {busy ? say({ en: 'Checking…', ar: 'جارٍ التحقق…' }) : say({ en: 'Apply', ar: 'تطبيق' })}
        </button>
      </div>
      {error && (
        <p id={`${id}-error`} className={editor['error']} role="alert">
          {say(error)}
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
  const say = useSay();
  const language = useLanguage();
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
          {say({
            en: 'The payment form could not load. Check your connection and try again.',
            ar: 'تعذّر تحميل نموذج الدفع. تحقق من اتصالك ثم حاول مرة أخرى.',
          })}
        </p>
        <button
          type="button"
          className={editor['primary']}
          onClick={() => {
            window.location.reload();
          }}
        >
          {say({ en: 'Try again', ar: 'حاول مرة أخرى' })}
        </button>
      </div>
    );
  }

  return (
    <div className={styles['payCard']} aria-busy={!formReady || phase !== 'paying'}>
      <p className={styles['status']} role="status" aria-live="polite">
        {phase === 'confirming' &&
          say({
            en: 'Payment received. Confirming it with the bank…',
            ar: 'وصلنا الدفع. نؤكده الآن مع البنك…',
          })}
        {phase === 'slow' &&
          say({
            en: 'Confirming is taking longer than usual. You do not need to pay again: this page updates by itself, and your invitation will also appear in My invitations.',
            ar: 'التأكيد يستغرق وقتًا أطول من المعتاد. لا حاجة للدفع مرة أخرى: تتحدّث هذه الصفحة وحدها، وستظهر دعوتك أيضًا في «دعواتي».',
          })}
        {phase === 'paid' &&
          say({
            en: 'Payment confirmed. Opening your invitation…',
            ar: 'تم تأكيد الدفع. نفتح دعوتك الآن…',
          })}
        {phase === 'paying' &&
          !formReady &&
          say({ en: 'Loading secure payment…', ar: 'جارٍ تحميل الدفع الآمن…' })}
      </p>
      {phase === 'paying' && !formReady && <Skeleton />}
      {phase === 'paying' && formReady && language === 'ar' && (
        <p className={editor['hint']}>تكتب بيانات بطاقتك في نموذج Paymob الآمن، وهو بالإنجليزية.</p>
      )}
      {/* Paymob's form is in English only, whatever the page is in. */}
      <div id={ELEMENT_ID} className={styles['pixel']} lang="en" dir="ltr" />
    </div>
  );
}
