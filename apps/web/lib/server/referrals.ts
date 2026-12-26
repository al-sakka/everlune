import { normalizeCode } from '../attribution';
import type { SqlDatabase } from './platform/types';

/**
 * Referral codes: a percentage off the invitation, credited to whoever shared the code.
 * Managed with `pnpm referrals` (scripts/referrals.mjs); this module reads them at checkout.
 */

export interface ReferralCode {
  readonly code: string;
  readonly discountPercent: number;
  readonly name: string;
  readonly email: string | null;
  readonly phone: string | null;
}

export const findReferral = async (
  db: SqlDatabase,
  value: string,
): Promise<ReferralCode | null> => {
  const code = normalizeCode(value);
  if (!code) return null;
  const row = await db
    .prepare('SELECT code, discount_percent, name, email, phone FROM referral_codes WHERE code = ?')
    .bind(code)
    .first<{
      code: string;
      discount_percent: number;
      name: string;
      email: string | null;
      phone: string | null;
    }>();
  return row
    ? {
        code: row.code,
        discountPercent: row.discount_percent,
        name: row.name,
        email: row.email,
        phone: row.phone,
      }
    : null;
};
