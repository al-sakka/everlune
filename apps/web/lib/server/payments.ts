import type { Language } from '../language';
import { emptyDraft } from '../editor/draft';
import type { Look } from '../showcase-templates';
import { PRICE } from '../pricing';
import { randomId } from './crypto';
import { createInvitation } from './invitations';
import type { Transaction } from './paymob';
import type { SqlDatabase } from './platform/types';

/**
 * Orders: one per checkout attempt, for one invitation.
 *
 *  - The amount and currency are fixed here, from the price list, never from the browser.
 *  - A payment counts only when the provider reports a successful, settled transaction for
 *    exactly that amount and currency through a configured integration.
 *  - Applying a transaction is idempotent (providers retry notifications) and atomic: the
 *    order is marked paid and its invitation unlocked in one database transaction.
 *  - A referral code with limited uses loses one in that same transaction, so only orders that
 *    went through count. One that has run out opens no new payment, but a payment opened before
 *    that keeps its price, a reload included: the customer may be paying it right now.
 */

/** The invitation's price in the smallest currency unit (piastres). */
export const ORDER_AMOUNT = Math.round(Number(PRICE.amount) * 100);
export const ORDER_CURRENCY = PRICE.currencyCode;
export const ORDER_ITEM = 'Everlune wedding invitation';

/** The price after a referral discount, in whole piastres. */
export const discountedAmount = (percent: number): number =>
  Math.round((ORDER_AMOUNT * (100 - Math.min(100, Math.max(0, percent)))) / 100);

/** A Paymob client secret lasts an hour; reuse it only while it has time to spare. */
const REUSE_MS = 45 * 60 * 1000;

/** How long an open payment keeps its price: an InstaPay transfer may already be on its way. */
const PRICE_MS = 24 * 60 * 60 * 1000;

type OrderStatus = 'pending' | 'paid' | 'refunded';

export interface Order {
  readonly id: string;
  readonly userId: string;
  readonly invitationId: string;
  readonly amount: number;
  readonly currency: string;
  readonly status: OrderStatus;
  readonly clientSecret: string | null;
  readonly providerOrderId: string | null;
  readonly referralCode: string | null;
  readonly discountPercent: number;
  readonly createdAt: number;
}

interface OrderRow {
  id: string;
  user_id: string;
  invitation_id: string;
  amount: number;
  currency: string;
  status: OrderStatus;
  client_secret: string | null;
  provider_order_id: string | null;
  referral_code: string | null;
  discount_percent: number;
  created_at: number;
}

const COLUMNS =
  'id, user_id, invitation_id, amount, currency, status, client_secret, provider_order_id, referral_code, discount_percent, created_at';

const order = (row: OrderRow): Order => ({
  id: row.id,
  userId: row.user_id,
  invitationId: row.invitation_id,
  amount: row.amount,
  currency: row.currency,
  status: row.status,
  clientSecret: row.client_secret,
  providerOrderId: row.provider_order_id,
  referralCode: row.referral_code,
  discountPercent: row.discount_percent,
  createdAt: row.created_at,
});

export const getOrder = async (db: SqlDatabase, id: string): Promise<Order | null> => {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM orders WHERE id = ?`)
    .bind(id)
    .first<OrderRow>();
  return row ? order(row) : null;
};

export type Checkout =
  | { readonly kind: 'reuse'; readonly order: Order }
  | { readonly kind: 'new'; readonly order: Order };

/**
 * Which referral discount the order should have: `undefined` takes whatever the open payment
 * has (a reload keeps an applied code), `null` none, otherwise that code.
 */
export type ReferralChoice = { readonly code: string; readonly percent: number } | null | undefined;

/**
 * The order to pay now: the account's recent unpaid order while its payment session is still
 * valid (a reload or a second tab must not start a second payment) and it has the chosen
 * discount, else a new order for the account's unpaid invitation (created if needed). A new
 * order still needs its intention, unless the discount makes it free or `cards` are not offered.
 */
export const openCheckout = async (
  db: SqlDatabase,
  {
    userId,
    timeZone,
    look,
    language,
    referral,
    source,
    cards = true,
    now,
  }: {
    userId: string;
    timeZone?: string;
    look?: Look;
    language?: Language;
    referral?: ReferralChoice;
    /** Where the customer came from (lib/attribution.ts), kept on the order for `pnpm stats`. */
    source?: string | undefined;
    /** Whether the payment needs a card form, which lasts less long than the order. */
    cards?: boolean;
    now: number;
  },
): Promise<Checkout> => {
  // Nobody has edited an invitation that is not paid for, so it follows the page's language until
  // then. So do the emails about the payment.
  if (language) {
    await db
      .prepare(
        `UPDATE invitations SET draft = json_set(draft, '$.language', ?)
         WHERE owner_id = ? AND paid_at IS NULL`,
      )
      .bind(language, userId)
      .run();
  }
  const byCode =
    referral === undefined
      ? ''
      : referral === null
        ? 'AND referral_code IS NULL'
        : 'AND referral_code = ?3';
  const reusable = db.prepare(
    `SELECT ${COLUMNS} FROM orders
       WHERE user_id = ?1 AND status = 'pending' AND amount > 0 AND created_at > ?2
         ${byCode}
       ORDER BY created_at DESC LIMIT 1`,
  );
  const recent = await (
    referral
      ? reusable.bind(userId, now - PRICE_MS, referral.code)
      : reusable.bind(userId, now - PRICE_MS)
  ).first<OrderRow>();
  if (recent && (!cards || (recent.client_secret && recent.created_at > now - REUSE_MS))) {
    return { kind: 'reuse', order: order(recent) };
  }
  const code = recent ? recent.referral_code : (referral?.code ?? null);
  const percent = recent ? recent.discount_percent : (referral?.percent ?? 0);

  const unpaid = await db
    .prepare(
      `SELECT id FROM invitations WHERE owner_id = ? AND paid_at IS NULL
       ORDER BY created_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ id: string }>();
  const invitationId =
    unpaid?.id ??
    (await createInvitation(db, {
      draft: emptyDraft(timeZone, look, language),
      ownerId: userId,
      now,
    }));
  const id = randomId(20);
  await db
    .prepare(
      `INSERT INTO orders (id, user_id, invitation_id, amount, currency, status, provider,
         referral_code, discount_percent, source, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, 'pending', 'paymob', ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      userId,
      invitationId,
      discountedAmount(percent),
      ORDER_CURRENCY,
      code,
      percent,
      source ?? null,
      now,
      now,
    )
    .run();
  const created = await getOrder(db, id);
  if (!created) throw new Error('Order was not created');
  return { kind: 'new', order: created };
};

/**
 * A fully discounted order needs no payment: it is marked paid and its invitation unlocked, in
 * one database transaction (the same as a confirmed payment). Null when its code ran out meanwhile.
 */
export const completeFreeOrder = async (
  db: SqlDatabase,
  free: Order,
  now: number,
): Promise<Order | null> => {
  if (free.amount !== 0) throw new Error('Only a free order can skip the payment');
  // Unique to this call: it tells whether this call is the one that completed the order.
  const transaction = `free:${free.referralCode ?? 'none'}:${randomId(12)}`;
  await db.batch([
    db
      .prepare(
        `UPDATE orders SET status = 'paid', provider = 'referral', paid_at = ?1,
           transaction_id = ?2, updated_at = ?1
         WHERE id = ?3 AND status = 'pending' AND amount = 0 AND NOT EXISTS (
             SELECT 1 FROM referral_codes WHERE code = orders.referral_code AND uses_left = 0)`,
      )
      .bind(now, transaction, free.id),
    db
      .prepare(
        `UPDATE referral_codes SET uses_left = uses_left - 1
         WHERE uses_left > 0 AND code = (
           SELECT referral_code FROM orders WHERE id = ?1 AND status = 'paid' AND transaction_id = ?2)`,
      )
      .bind(free.id, transaction),
    db
      .prepare(
        `UPDATE invitations SET paid_at = ?1 WHERE id = ?2 AND paid_at IS NULL AND EXISTS (
           SELECT 1 FROM orders WHERE id = ?3 AND status = 'paid' AND amount = 0)`,
      )
      .bind(now, free.invitationId, free.id),
  ]);
  const paid = await getOrder(db, free.id);
  if (!paid) throw new Error('Free order was not found');
  if (paid.status !== 'paid') return null;
  return separateDuplicate(db, paid, now);
};

/**
 * The owner saw an InstaPay transfer arrive (./instapay): the order becomes paid and its invitation
 * unlocks, in one database transaction, as for a confirmed card payment. Also for a transfer they
 * had marked as not received. Null when there is nothing to approve, or it was paid already.
 */
export const approveTransfer = async (
  db: SqlDatabase,
  orderId: string,
  now: number,
): Promise<Order | null> => {
  // Unique to this call: it tells whether this call is the one that completed the order.
  const transaction = `instapay:${randomId(12)}`;
  const mine = `SELECT id FROM orders WHERE id = ?1 AND status = 'paid' AND transaction_id = ?2`;
  await db.batch([
    db
      .prepare(
        `UPDATE orders SET status = 'paid', provider = 'instapay', paid_at = ?1,
           transaction_id = ?2, updated_at = ?1
         WHERE id = ?3 AND status = 'pending'
           AND EXISTS (SELECT 1 FROM instapay_claims WHERE order_id = ?3)`,
      )
      .bind(now, transaction, orderId),
    db
      .prepare(
        `UPDATE instapay_claims SET status = 'approved', decided_at = ?3 WHERE order_id IN (${mine})`,
      )
      .bind(orderId, transaction, now),
    db
      .prepare(
        `UPDATE referral_codes SET uses_left = uses_left - 1
         WHERE uses_left > 0 AND code IN (SELECT referral_code FROM orders WHERE id IN (${mine}))`,
      )
      .bind(orderId, transaction),
    db
      .prepare(
        `UPDATE invitations SET paid_at = ?3
         WHERE paid_at IS NULL AND id IN (SELECT invitation_id FROM orders WHERE id IN (${mine}))`,
      )
      .bind(orderId, transaction, now),
  ]);
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM orders WHERE id IN (${mine})`)
    .bind(orderId, transaction)
    .first<OrderRow>();
  return row ? separateDuplicate(db, order(row), now) : null;
};

/** Records the provider's payment intention for an order. */
export const attachIntention = async (
  db: SqlDatabase,
  orderId: string,
  intention: { id: string; clientSecret: string; orderId: string },
  now: number,
): Promise<Order> => {
  await db
    .prepare(
      `UPDATE orders SET intention_id = ?, client_secret = ?, provider_order_id = ?, updated_at = ?
       WHERE id = ? AND status = 'pending'`,
    )
    .bind(intention.id, intention.clientSecret, intention.orderId, now, orderId)
    .run();
  const updated = await getOrder(db, orderId);
  if (!updated) throw new Error('Order not found');
  return updated;
};

export type ApplyResult =
  | { readonly outcome: 'paid'; readonly order: Order }
  | { readonly outcome: 'not-paid' | 'refunded'; readonly order: Order }
  | { readonly outcome: 'unknown-order' | 'mismatch' };

const findOrder = async (db: SqlDatabase, transaction: Transaction) => {
  const byProvider = await db
    .prepare(`SELECT ${COLUMNS} FROM orders WHERE provider_order_id = ?`)
    .bind(transaction.providerOrderId)
    .first<OrderRow>();
  if (byProvider) return order(byProvider);
  // Our order id travels as the merchant reference; accept it only if the provider ids agree.
  if (!transaction.merchantReference) return null;
  const byReference = await getOrder(db, transaction.merchantReference);
  return byReference &&
    (byReference.providerOrderId === null ||
      byReference.providerOrderId === transaction.providerOrderId)
    ? byReference
    : null;
};

/**
 * Applies a verified transaction to its order. Safe to call any number of times, from the
 * notification, the redirect and the status check alike.
 */
export const applyTransaction = async (
  db: SqlDatabase,
  transaction: Transaction,
  { integrations, now }: { integrations: ReadonlySet<number>; now: number },
): Promise<ApplyResult> => {
  const found = await findOrder(db, transaction);
  if (!found) {
    console.warn('[everlune] payment for an unknown order', transaction.providerOrderId);
    return { outcome: 'unknown-order' };
  }

  if (transaction.refunded || transaction.voided) {
    if (found.status === 'paid') {
      await db
        .prepare(`UPDATE orders SET status = 'refunded', updated_at = ? WHERE id = ?`)
        .bind(now, found.id)
        .run();
      console.warn('[everlune] payment refunded or voided', found.id);
    }
    return { outcome: 'refunded', order: (await getOrder(db, found.id)) ?? found };
  }
  if (!transaction.success || transaction.pending) return { outcome: 'not-paid', order: found };

  if (
    transaction.amount !== found.amount ||
    transaction.currency !== found.currency ||
    !integrations.has(transaction.integrationId)
  ) {
    console.error('[everlune] payment does not match its order', {
      order: found.id,
      amount: transaction.amount,
      currency: transaction.currency,
      integration: transaction.integrationId,
    });
    return { outcome: 'mismatch' };
  }

  if (found.status === 'pending') {
    // One database transaction: the order becomes paid and, if this call made it so, its
    // invitation unlocks. A repeated notification changes nothing.
    await db.batch([
      // First, while the order is still pending: a repeated notification takes no second use.
      db
        .prepare(
          `UPDATE referral_codes SET uses_left = uses_left - 1
           WHERE uses_left > 0 AND code = (
             SELECT referral_code FROM orders WHERE id = ? AND status = 'pending')`,
        )
        .bind(found.id),
      db
        .prepare(
          `UPDATE orders SET status = 'paid', paid_at = ?1, transaction_id = ?2,
             provider_order_id = COALESCE(provider_order_id, ?3), updated_at = ?1
           WHERE id = ?4 AND status = 'pending'`,
        )
        .bind(now, transaction.id, transaction.providerOrderId, found.id),
      db
        .prepare(
          `UPDATE invitations SET paid_at = ?1
           WHERE id = ?2 AND paid_at IS NULL AND EXISTS (
             SELECT 1 FROM orders WHERE id = ?3 AND status = 'paid' AND transaction_id = ?4)`,
        )
        .bind(now, found.invitationId, found.id, transaction.id),
    ]);
  }
  const paid = (await getOrder(db, found.id)) ?? found;
  if (paid.status !== 'paid') return { outcome: 'not-paid', order: paid };
  return { outcome: 'paid', order: await separateDuplicate(db, paid, now) };
};

/**
 * Two paid orders for one invitation (an old payment session paid after a new one was opened)
 * must not leave the customer with nothing for the second payment: the later order gets an
 * invitation of its own.
 */
const separateDuplicate = async (db: SqlDatabase, paid: Order, now: number): Promise<Order> => {
  const first = await db
    .prepare(
      `SELECT id FROM orders WHERE invitation_id = ? AND status IN ('paid', 'refunded')
       ORDER BY paid_at, id LIMIT 1`,
    )
    .bind(paid.invitationId)
    .first<{ id: string }>();
  if (!first || first.id === paid.id) return paid;
  const invitationId = await createInvitation(db, {
    draft: emptyDraft(),
    ownerId: paid.userId,
    now,
  });
  await db.batch([
    db.prepare('UPDATE invitations SET paid_at = ? WHERE id = ?').bind(now, invitationId),
    db
      .prepare('UPDATE orders SET invitation_id = ?, updated_at = ? WHERE id = ?')
      .bind(invitationId, now, paid.id),
  ]);
  console.warn('[everlune] second payment for one invitation: gave it its own', paid.id);
  return (await getOrder(db, paid.id)) ?? paid;
};
