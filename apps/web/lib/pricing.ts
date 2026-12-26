/** Launch pricing, shared by the homepage and the template demos. */
export const PRICE = { amount: '199', currency: 'EGP', label: '199 EGP' } as const;

/**
 * The discount guests get through the link at the end of an invitation. The code itself is in the
 * database (migration 0005, `pnpm referrals`): change or remove both together.
 */
export const GUEST_OFFER = { code: 'GUEST10', percent: 10 } as const;
