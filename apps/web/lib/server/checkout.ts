import 'server-only';
import { allow, type User } from './auth';
import {
  applyTransaction,
  attachIntention,
  completeFreeOrder,
  getOrder,
  openCheckout,
  ORDER_AMOUNT,
  ORDER_ITEM,
  type ApplyResult,
  type Order,
  type ReferralChoice,
} from './payments';
import type { Look } from '../showcase-templates';
import {
  createIntention,
  inquireTransaction,
  type PaymentMethod,
  paymobConfig,
  type PaymobConfig,
  type Transaction,
} from './paymob';
import { getPlatform } from './platform';
import { findReferral } from './referrals';
import { publicOrigin } from './request';

/** The order of the options on the checkout page. */
const METHOD_ORDER: readonly PaymentMethod[] = ['apple-pay', 'google-pay', 'card'];

/** What the customer pays, in the smallest currency unit. */
export interface Price {
  readonly list: number;
  readonly total: number;
  readonly currency: string;
  readonly referral: { readonly code: string; readonly percent: number } | null;
}

export type CheckoutSession =
  | {
      readonly ok: true;
      readonly kind: 'pay';
      readonly price: Price;
      readonly orderId: string;
      readonly publicKey: string;
      readonly clientSecret: string;
      readonly methods: readonly PaymentMethod[];
    }
  | {
      readonly ok: true;
      readonly kind: 'free';
      readonly price: Price;
      readonly invitationId: string;
    }
  | {
      readonly ok: false;
      readonly reason:
        'unconfigured' | 'busy' | 'error' | 'invalid-code' | 'used-code' | 'too-many-codes';
    };

const HOUR = 60 * 60 * 1000;

const priceOf = (order: Order): Price => ({
  list: ORDER_AMOUNT,
  total: order.amount,
  currency: order.currency,
  referral: order.referralCode
    ? { code: order.referralCode, percent: order.discountPercent }
    : null,
});

/**
 * Opens (or resumes) this account's payment session. `referral`: undefined keeps whatever the
 * open payment has, '' removes the code, anything else applies that code. `suggested` is a code
 * from the link the customer arrived by: used only when they made no choice, and never an error.
 */
export const startCheckout = async (
  user: User,
  {
    timeZone,
    look,
    referral,
    suggested,
    source,
  }: {
    timeZone?: string;
    look?: Look;
    referral?: string;
    suggested?: string | undefined;
    source?: string | undefined;
  } = {},
): Promise<CheckoutSession> => {
  const { db } = await getPlatform();
  const now = Date.now();
  if (!(await allow(db, `checkout:${user.id}`, 30, HOUR, now))) {
    return { ok: false, reason: 'busy' };
  }

  let choice: ReferralChoice;
  if (referral !== undefined && referral.trim() !== '') {
    // Wrong guesses are limited, so codes cannot be found by trying many.
    if (!(await allow(db, `referral:${user.id}`, 10, HOUR, now))) {
      return { ok: false, reason: 'too-many-codes' };
    }
    const found = await findReferral(db, referral);
    if (!found) return { ok: false, reason: 'invalid-code' };
    if (found.usesLeft === 0) return { ok: false, reason: 'used-code' };
    choice = { code: found.code, percent: found.discountPercent };
  } else if (referral !== undefined) {
    choice = null;
  } else if (suggested && (await allow(db, `referral:${user.id}`, 10, HOUR, now))) {
    const found = await findReferral(db, suggested);
    // A free invitation is only ever created on purpose, by typing the code.
    if (found && found.usesLeft !== 0 && found.discountPercent < 100) {
      choice = { code: found.code, percent: found.discountPercent };
    }
  }

  const config = paymobConfig();
  // A full discount needs no payment provider; anything else does.
  if (!config && (choice === undefined || choice === null || choice.percent < 100)) {
    return { ok: false, reason: 'unconfigured' };
  }

  const checkout = await openCheckout(db, {
    userId: user.id,
    ...(timeZone ? { timeZone } : {}),
    ...(look ? { look } : {}),
    referral: choice,
    source,
    now,
  });
  if (checkout.order.amount === 0) {
    const paid = await completeFreeOrder(db, checkout.order, Date.now());
    if (!paid) return { ok: false, reason: 'used-code' };
    return { ok: true, kind: 'free', price: priceOf(paid), invitationId: paid.invitationId };
  }
  if (!config) return { ok: false, reason: 'unconfigured' };
  const session = (order: Order, clientSecret: string): CheckoutSession => ({
    ok: true,
    kind: 'pay',
    price: priceOf(order),
    orderId: order.id,
    publicKey: config.publicKey,
    clientSecret,
    methods: METHOD_ORDER.filter((method) => config.integrations.has(method)),
  });
  if (checkout.kind === 'reuse' && checkout.order.clientSecret) {
    return session(checkout.order, checkout.order.clientSecret);
  }
  try {
    const origin = await publicOrigin();
    const intention = await createIntention(config, {
      reference: checkout.order.id,
      amount: checkout.order.amount,
      currency: checkout.order.currency,
      item: ORDER_ITEM,
      customer: { email: user.email, name: user.name },
      notificationUrl: `${origin}/api/payments/paymob`,
      redirectionUrl: `${origin}/checkout/return`,
    });
    const order = await attachIntention(db, checkout.order.id, intention, Date.now());
    return order.clientSecret ? session(order, order.clientSecret) : { ok: false, reason: 'error' };
  } catch (error) {
    console.error('[everlune] checkout failed', error instanceof Error ? error.message : error);
    return { ok: false, reason: 'error' };
  }
};

/** Applies a transaction verified by the caller (signature checked, or fetched from Paymob). */
export const recordTransaction = async (
  config: PaymobConfig,
  transaction: Transaction,
): Promise<ApplyResult> =>
  applyTransaction((await getPlatform()).db, transaction, {
    integrations: new Set(config.integrations.values()),
    now: Date.now(),
  });

export type CheckoutStatus =
  | { readonly status: 'paid'; readonly invitationId: string }
  | { readonly status: 'pending' | 'refunded' }
  | { readonly status: 'not-found' };

/**
 * The state of one of this account's orders. While it is pending, Paymob is asked directly at
 * most every few seconds (when PAYMOB_API_KEY is set), in case its notification cannot reach
 * this server.
 */
export const checkoutStatus = async (user: User, orderId: string): Promise<CheckoutStatus> => {
  if (!/^[a-z0-9]{20}$/.test(orderId)) return { status: 'not-found' };
  const { db } = await getPlatform();
  let order = await getOrder(db, orderId);
  if (order?.userId !== user.id) return { status: 'not-found' };

  const config = paymobConfig();
  if (
    order.status === 'pending' &&
    order.providerOrderId &&
    config?.apiKey &&
    (await allow(db, `inquiry:${order.id}`, 1, 5000, Date.now()))
  ) {
    const transaction = await inquireTransaction(config, order.providerOrderId).catch(
      (error: unknown) => {
        console.error(
          '[everlune] Paymob inquiry error',
          error instanceof Error ? error.message : error,
        );
        return null;
      },
    );
    if (transaction?.providerOrderId === order.providerOrderId) {
      const result = await recordTransaction(config, transaction);
      if ('order' in result) order = result.order;
    }
  }
  if (order.status === 'paid') return { status: 'paid', invitationId: order.invitationId };
  return { status: order.status };
};
