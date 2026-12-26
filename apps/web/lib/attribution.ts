import { GUEST_OFFER } from './pricing';

/**
 * Where a visitor came from, read in the browser on arrival and carried to their order in two
 * first-party cookies. Links to share:
 *
 *   /?utm_source=tiktok&utm_campaign=kids-reel   a channel (and, optionally, one post or ad)
 *   /?ref=NOUR10                                 a partner: their code is applied at checkout
 */
export const SOURCE_COOKIE = 'everlune-source';
export const CODE_COOKIE = 'everlune-code';

/** The steps counted before a payment, in order (the `funnel` table). */
export const FUNNEL_STEPS = ['visit', 'example', 'create', 'checkout'] as const;
export type FunnelStep = (typeof FUNNEL_STEPS)[number];

/** Letters, digits and dashes, 3–32 characters; stored in capitals. */
export const normalizeCode = (value: string): string | null => {
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$/.test(code) ? code : null;
};

/** A source as stored: `tiktok`, `tiktok/kids-reel`, `instagram.com`. Undefined when malformed. */
export const readSource = (value: string | undefined): string | undefined =>
  value && /^[a-z0-9][a-z0-9._-]{0,39}(?:\/[a-z0-9][a-z0-9._-]{0,39})?$/.test(value)
    ? value
    : undefined;

const label = (value: string | null) =>
  readSource(value?.trim().toLowerCase().replace(/\s+/g, '-').slice(0, 40));

/** Places the visitor passes through on the way to paying, not where they came from. */
const PASSED_THROUGH = /(?:^|\.)(?:accounts\.google\.com|paymob\.com)$/;

const referringSite = (referrer: string, ownHost: string) => {
  if (!URL.canParse(referrer)) return undefined;
  const { host, hostname } = new URL(referrer);
  if (host === ownHost || PASSED_THROUGH.test(hostname)) return undefined;
  return label(hostname.replace(/^(?:www|m|l|lm)\./, ''));
};

export interface Arrival {
  readonly source?: string;
  readonly code?: string;
  /** Named by the link itself: replaces an earlier source. A referring site does not. */
  readonly explicit: boolean;
}

export const arrivalFrom = (search: string, referrer: string, ownHost: string): Arrival => {
  const params = new URLSearchParams(search);
  const code = normalizeCode(params.get('ref') ?? '');
  const channel =
    label(params.get('utm_source')) ??
    // The link on an invitation carries only the guests' code, to keep the page small.
    (code === GUEST_OFFER.code ? 'guest' : code?.toLowerCase());
  const campaign = channel && label(params.get('utm_campaign'));
  const source = channel
    ? campaign
      ? `${channel}/${campaign}`
      : channel
    : referringSite(referrer, ownHost);
  return {
    ...(source ? { source } : {}),
    ...(code ? { code } : {}),
    explicit: channel !== undefined,
  };
};
