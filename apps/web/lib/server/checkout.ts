import 'server-only';
import { allow, type User } from './auth';
import {
  applyTransaction,
  attachIntention,
  getOrder,
  openCheckout,
  ORDER_ITEM,
  type ApplyResult,
} from './payments';
import {
  createIntention,
  inquireTransaction,
  type PaymentMethod,
  paymobConfig,
  type PaymobConfig,
  type Transaction,
} from './paymob';
import { getPlatform } from './platform';
import { publicOrigin } from './request';

/** The order of the options on the checkout page. */
const METHOD_ORDER: readonly PaymentMethod[] = ['apple-pay', 'google-pay', 'card'];

export type CheckoutSession =
  | {
      readonly ok: true;
      readonly orderId: string;
      readonly publicKey: string;
      readonly clientSecret: string;
      readonly methods: readonly PaymentMethod[];
    }
  | { readonly ok: false; readonly reason: 'unconfigured' | 'busy' | 'error' };

/** Opens (or resumes) this account's payment session. */
export const startCheckout = async (user: User, timeZone?: string): Promise<CheckoutSession> => {
  const config = paymobConfig();
  if (!config) return { ok: false, reason: 'unconfigured' };
  const { db } = await getPlatform();
  const now = Date.now();
  if (!(await allow(db, `checkout:${user.id}`, 20, 60 * 60 * 1000, now))) {
    return { ok: false, reason: 'busy' };
  }
  const session = (clientSecret: string, orderId: string): CheckoutSession => ({
    ok: true,
    orderId,
    publicKey: config.publicKey,
    clientSecret,
    methods: METHOD_ORDER.filter((method) => config.integrations.has(method)),
  });

  const checkout = await openCheckout(db, {
    userId: user.id,
    ...(timeZone ? { timeZone } : {}),
    now,
  });
  if (checkout.kind === 'reuse' && checkout.order.clientSecret) {
    return session(checkout.order.clientSecret, checkout.order.id);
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
    return order.clientSecret
      ? session(order.clientSecret, order.id)
      : { ok: false, reason: 'error' };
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
