'use client';

import { useEffect, useRef, useState } from 'react';
import { startCheckoutAction } from '@/app/(site)/create/actions';
import type { CheckoutSession } from '@/lib/server/checkout';
import editor from '@/components/editor/Editor.module.css';
import styles from './Checkout.module.css';

const ELEMENT_ID = 'paymob-pixel';

type Ready = Extract<CheckoutSession, { ok: true }>;

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'ready'; readonly session: Ready }
  | { readonly kind: 'error'; readonly message: string };

/** What the couple sees while the payment is confirmed. */
type Phase = 'paying' | 'confirming' | 'slow' | 'paid';

const MESSAGES: Record<Exclude<CheckoutSession, { ok: true }>['reason'], string> = {
  unconfigured: 'Payments are not set up on this server yet.',
  busy: 'Too many payment attempts. Please wait a little and try again.',
  error: 'We could not open the payment just now. Please try again.',
};

/** Pixel reports a failed attempt itself; only a success moves on to confirming. */
const failed = (response: unknown): boolean => {
  if (typeof response !== 'object' || response === null) return false;
  const value = response as { success?: unknown; data?: { success?: unknown } };
  return value.success === false || value.data?.success === false;
};

/**
 * The payment: Paymob's Pixel (card fields, Apple Pay and Google Pay) on our page. Card details
 * go straight from the browser to Paymob. The page then waits for the server to confirm the
 * payment (Paymob's signed notification) and opens the new invitation in the editor.
 */
export function Checkout() {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [phase, setPhase] = useState<Phase>('paying');
  const [formReady, setFormReady] = useState(false);
  const phaseRef = useRef<Phase>('paying');
  const started = useRef(false);

  const moveTo = (next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
  };

  // Open (or resume) the payment session once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    startCheckoutAction(Intl.DateTimeFormat().resolvedOptions().timeZone)
      .then((session) => {
        setState(
          session.ok
            ? { kind: 'ready', session }
            : { kind: 'error', message: MESSAGES[session.reason] },
        );
      })
      .catch(() => {
        setState({
          kind: 'error',
          message: 'We could not reach the server. Check your connection and try again.',
        });
      });
  }, []);

  const session = state.kind === 'ready' ? state.session : null;

  // Render Paymob's form into the container.
  useEffect(() => {
    if (!session) return;
    // An object, so the async work below sees the cleanup's change.
    const run = { cancelled: false };
    const container = document.getElementById(ELEMENT_ID);
    void (async () => {
      try {
        await import('paymob-pixel');
        if (run.cancelled || !container || !window.Pixel) return;
        container.replaceChildren();
        new window.Pixel({
          publicKey: session.publicKey,
          clientSecret: session.clientSecret,
          paymentMethods: [...session.methods],
          elementId: ELEMENT_ID,
          showSaveCard: false,
          forceSaveCard: false,
          afterPaymentComplete: (response) => {
            if (!failed(response)) moveTo('confirming');
          },
          customStyle: {
            Font_Family: 'inherit',
            Color_Primary: '#14163a',
            Color_Border_Payment_Button: '#14163a',
            Text_Color_For_Payment_Button: '#f6f0e6',
            Radius_Border: '12',
            Width_of_Container: '100%',
          },
        });
        setFormReady(true);
      } catch {
        if (!run.cancelled) {
          setState({
            kind: 'error',
            message: 'The payment form could not load. Check your connection and try again.',
          });
        }
      }
    })();
    return () => {
      run.cancelled = true;
      container?.replaceChildren();
    };
  }, [session]);

  // Wait for the server to confirm the payment: gently while the form is open, quickly once
  // Paymob says it went through.
  useEffect(() => {
    if (!session) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let confirmingSince = 0;
    const tick = async () => {
      if (!document.hidden) {
        try {
          const response = await fetch(
            `/api/checkout/status?order=${encodeURIComponent(session.orderId)}`,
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
      if (!stopped)
        timer = setTimeout(() => void tick(), phaseRef.current === 'paying' ? 4000 : 1500);
    };
    timer = setTimeout(() => void tick(), 1500);
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [session]);

  if (state.kind === 'error') {
    return (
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
      {phase === 'paying' && !formReady && (
        <div className={styles['skeleton']} aria-hidden="true">
          <span />
          <span />
          <span />
        </div>
      )}
      <div id={ELEMENT_ID} className={styles['pixel']} />
    </div>
  );
}
