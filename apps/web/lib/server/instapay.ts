import { DEFAULT_LANGUAGE, isLanguage, type Language } from '../language';
import type { SqlDatabase } from './platform/types';

/**
 * InstaPay transfers, checked by hand. InstaPay cannot tell a website that money arrived, so the
 * customer says who sent it, and the owner compares that with the bank account and approves it
 * (`approveTransfer` in ./payments). What the customer says never unlocks anything.
 */

export interface InstapayConfig {
  /** Opens InstaPay, ready to send the money to Everlune's account. */
  readonly link: string;
  /** What the QR code says: InstaPay signs the one in its app, for its own scanner. */
  readonly qr: string;
  /** The account that may approve transfers. */
  readonly approver: string;
}

const httpsUrl = (value: string | undefined) => {
  const url = value?.trim() ?? '';
  return /^https:\/\/\S+$/.test(url) ? url : null;
};

/** Null when InstaPay is not offered. Without an approver nobody could ever approve a transfer. */
export const instapayConfig = (env = process.env): InstapayConfig | null => {
  const link = httpsUrl(env['INSTAPAY_LINK']);
  const approver = env['INSTAPAY_APPROVER_EMAIL']?.trim().toLowerCase();
  if (!link || !approver) return null;
  return { approver, link, qr: httpsUrl(env['INSTAPAY_QR']) ?? link };
};

/** Whether this account may see and approve transfers. */
export const mayApprove = (user: { readonly email: string }, config = instapayConfig()): boolean =>
  user.email.toLowerCase() === config?.approver;

export type ClaimStatus = 'waiting' | 'approved' | 'declined' | 'withdrawn';

/** The sender's name as typed, on one line. Undefined when it is no name. */
export const senderName = (value: unknown): string | undefined => {
  if (typeof value !== 'string') return undefined;
  const name = value
    .replace(/(?![\s\u200c\u200d])\p{C}/gu, '')
    .replace(/\s+/g, ' ')
    .trim();
  return name.length >= 2 && name.length <= 80 && /\p{L}/u.test(name) ? name : undefined;
};

/** The customer says they sent the money for their own unpaid order. False when it is not one. */
export const claimTransfer = async (
  db: SqlDatabase,
  {
    orderId,
    userId,
    sender,
    now,
  }: { orderId: string; userId: string; sender: string; now: number },
): Promise<boolean> => {
  await db
    .prepare(
      `INSERT INTO instapay_claims (order_id, sender, status, claimed_at)
       SELECT id, ?1, 'waiting', ?2 FROM orders
         WHERE id = ?3 AND user_id = ?4 AND status = 'pending' AND amount > 0
       ON CONFLICT (order_id) DO UPDATE
         SET sender = excluded.sender, status = 'waiting', claimed_at = excluded.claimed_at,
             decided_at = NULL
         WHERE status <> 'approved'`,
    )
    .bind(sender, now, orderId, userId)
    .run();
  return (await claimOf(db, orderId, userId)) === 'waiting';
};

/** What became of an order's transfer; null when none was claimed. */
export const claimOf = async (
  db: SqlDatabase,
  orderId: string,
  userId: string,
): Promise<ClaimStatus | null> => {
  const row = await db
    .prepare(
      `SELECT c.status FROM instapay_claims c JOIN orders o ON o.id = c.order_id
       WHERE c.order_id = ? AND o.user_id = ?`,
    )
    .bind(orderId, userId)
    .first<{ status: ClaimStatus }>();
  return row?.status ?? null;
};

/** The customer has not sent it after all. It stays in the owner's list, in case they had. */
export const withdrawTransfer = async (
  db: SqlDatabase,
  { orderId, userId, now }: { orderId: string; userId: string; now: number },
): Promise<void> => {
  await db
    .prepare(
      `UPDATE instapay_claims SET status = 'withdrawn', decided_at = ?
       WHERE order_id = ? AND status = 'waiting'
         AND EXISTS (SELECT 1 FROM orders WHERE id = order_id AND user_id = ?)`,
    )
    .bind(now, orderId, userId)
    .run();
};

/** The owner found no such money. False when it was no longer waiting. */
export const declineTransfer = async (
  db: SqlDatabase,
  orderId: string,
  now: number,
): Promise<boolean> => {
  const row = await db
    .prepare(
      `UPDATE instapay_claims SET status = 'declined', decided_at = ?
       WHERE order_id = ? AND status = 'waiting' RETURNING order_id`,
    )
    .bind(now, orderId)
    .first();
  return row !== null;
};

/** The account's order whose transfer is being checked. */
export const orderBeingChecked = async (
  db: SqlDatabase,
  userId: string,
): Promise<string | null> => {
  const row = await db
    .prepare(
      `SELECT o.id FROM orders o JOIN instapay_claims c ON c.order_id = o.id
       WHERE o.user_id = ? AND o.status = 'pending' AND c.status = 'waiting'
       ORDER BY c.claimed_at DESC LIMIT 1`,
    )
    .bind(userId)
    .first<{ id: string }>();
  return row?.id ?? null;
};

export interface Transfer {
  readonly orderId: string;
  readonly sender: string;
  readonly email: string;
  readonly amount: number;
  readonly currency: string;
  readonly referral: { readonly code: string; readonly percent: number } | null;
  readonly status: ClaimStatus;
  /** Paid some other way meanwhile, by card. */
  readonly paidOtherwise: boolean;
  readonly claimedAt: number;
  /** What to write to the customer in: the language their invitation is in. */
  readonly language: Language;
}

interface TransferRow {
  order_id: string;
  sender: string;
  email: string;
  amount: number;
  currency: string;
  referral_code: string | null;
  discount_percent: number;
  status: ClaimStatus;
  order_status: string;
  claimed_at: number;
  language: string | null;
}

const TRANSFERS = `SELECT c.order_id, c.sender, u.email, o.amount, o.currency, o.referral_code,
    o.discount_percent, c.status, o.status AS order_status, c.claimed_at,
    (SELECT json_extract(i.draft, '$.language') FROM invitations i WHERE i.id = o.invitation_id)
      AS language
  FROM instapay_claims c JOIN orders o ON o.id = c.order_id JOIN users u ON u.id = o.user_id`;

const transfer = (row: TransferRow): Transfer => ({
  orderId: row.order_id,
  sender: row.sender,
  email: row.email,
  amount: row.amount,
  currency: row.currency,
  referral: row.referral_code ? { code: row.referral_code, percent: row.discount_percent } : null,
  status: row.status,
  paidOtherwise: row.status !== 'approved' && row.order_status !== 'pending',
  claimedAt: row.claimed_at,
  language: isLanguage(row.language) ? row.language : DEFAULT_LANGUAGE,
});

export const getTransfer = async (db: SqlDatabase, orderId: string): Promise<Transfer | null> => {
  const row = await db
    .prepare(`${TRANSFERS} WHERE c.order_id = ?`)
    .bind(orderId)
    .first<TransferRow>();
  return row ? transfer(row) : null;
};

/** Every transfer still to check, oldest first, and the latest ones already dealt with. */
export const listTransfers = async (
  db: SqlDatabase,
): Promise<{ readonly waiting: readonly Transfer[]; readonly done: readonly Transfer[] }> => {
  const [waiting, done] = await Promise.all([
    db
      .prepare(`${TRANSFERS} WHERE c.status = 'waiting' ORDER BY c.claimed_at LIMIT 200`)
      .all<TransferRow>(),
    db
      .prepare(`${TRANSFERS} WHERE c.status <> 'waiting' ORDER BY c.decided_at DESC LIMIT 20`)
      .all<TransferRow>(),
  ]);
  return { waiting: waiting.results.map(transfer), done: done.results.map(transfer) };
};
