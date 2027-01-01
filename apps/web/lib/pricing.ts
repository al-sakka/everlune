import { inBoth, type Words } from './language';
import { money } from './money';

const AMOUNT = '199';
const CURRENCY = 'EGP';

/** Launch pricing, shared by the homepage and the template demos. */
export const PRICE = {
  amount: AMOUNT,
  /** What payments and orders are in. */
  currencyCode: CURRENCY,
  currency: { en: 'EGP', ar: 'جنيه مصري' },
  label: inBoth((language) => money(Number(AMOUNT) * 100, CURRENCY, language)),
} as const satisfies { amount: string; currencyCode: string; currency: Words; label: Words };

/**
 * The discount guests get through the link at the end of an invitation. The code itself is in the
 * database (migration 0005, `pnpm referrals`): change or remove both together.
 */
export const GUEST_OFFER = { code: 'GUEST10', percent: 10 } as const;
