import {
  GIFT_BUDGETS,
  GIFT_RECIPIENTS,
  GIFT_SEEN_LIMITS,
  type GiftIdea,
  type GiftRecipient,
  type GiftRefusal,
  type GiftResponse,
  type Gifts,
  type GiftWish,
  type Invitation,
} from '@everlune/invitation-core';
import { z } from 'zod';
import type { GiftRequest } from '../ai/gift-ideas';
import { allow } from './auth';
import type { SqlDatabase } from './platform/types';

/**
 * Answers a guest whose list was not written ahead (POST /i/<slug>/gifts; see ./gift-lists). Kept apart from the route so
 * every rule is unit-tested: only published invitations whose couple asked for it, and never
 * more lists than the free AI allowance can spare.
 */

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Lists per address per invitation per hour: a family choosing together, never a script. */
export const LISTS_PER_HOUR = 15;
/** Lists per invitation per day, so one busy invitation cannot use up everyone's. */
export const LISTS_PER_INVITATION = 60;
/**
 * Lists per day across the site, at 7 neurons each. With the lists written ahead they take under
 * half of Workers AI's free allowance, which leaves room for the childhood portraits.
 */
export const LISTS_PER_DAY = 150;

const requestSchema = z.strictObject({
  recipient: z.enum(GIFT_RECIPIENTS),
  budget: z.enum(GIFT_BUDGETS),
  seen: z.array(z.string().max(GIFT_SEEN_LIMITS.length)).max(GIFT_SEEN_LIMITS.count).default([]),
});

const isEmpty = (wish: GiftWish) => wish.interests.length === 0 && wish.note === undefined;

/**
 * What to go by for a recipient. A person the couple said nothing about gets ideas for the home;
 * without wishes for the home, a gift for both draws on what each of them loves.
 */
export const wishFor = (gifts: Gifts, recipient: GiftRecipient): GiftWish => {
  if (recipient !== 'both' && !isEmpty(gifts[recipient])) return gifts[recipient];
  if (recipient !== 'both' || !isEmpty(gifts.home)) return gifts.home;
  const { partner1, partner2 } = gifts;
  const note = [
    partner1.note && `The bride: ${partner1.note}`,
    partner2.note && `The groom: ${partner2.note}`,
  ]
    .filter(Boolean)
    .join('\n');
  return {
    interests: [...new Set([...partner1.interests, ...partner2.interests])],
    ...(note ? { note } : {}),
  };
};

export interface GiftListRequest {
  readonly db: SqlDatabase;
  /** The published invitation and its record id, or undefined when there is none. */
  readonly published: { readonly id: string; readonly invitation: Invitation } | undefined;
  readonly body: unknown;
  readonly address: string;
  readonly now: number;
  /** The AI, or undefined when it is not configured. */
  readonly suggest: ((request: GiftRequest) => Promise<GiftIdea[]>) | undefined;
}

export interface GiftOutcome {
  readonly status: number;
  readonly body: GiftResponse;
}

const refuse = (status: number, error: GiftRefusal): GiftOutcome => ({
  status,
  body: { ok: false, error },
});

export const giftList = async ({
  db,
  published,
  body,
  address,
  now,
  suggest,
}: GiftListRequest): Promise<GiftOutcome> => {
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return refuse(400, 'invalid');
  const gifts = published?.invitation.gifts;
  if (!published || !gifts) return refuse(404, 'unavailable');
  if (!suggest) {
    console.error('[everlune] gift ideas skipped: Workers AI is not configured');
    return refuse(503, 'unavailable');
  }
  // Narrowest first: a guest over their own limit does not use up anyone else's.
  const { id, invitation } = published;
  const allowed =
    (await allow(db, `gifts:${id}:${address}`, LISTS_PER_HOUR, HOUR, now)) &&
    (await allow(db, `gifts:${id}`, LISTS_PER_INVITATION, DAY, now)) &&
    (await allow(db, 'gifts', LISTS_PER_DAY, DAY, now));
  if (!allowed) return refuse(429, 'busy');

  const { recipient, budget, seen } = parsed.data;
  try {
    const ideas = await suggest({
      recipient,
      budget,
      seen,
      wish: wishFor(gifts, recipient),
      timeZone: invitation.event.timeZone,
      locale: invitation.locale,
    });
    return { status: 200, body: { ok: true, ideas } };
  } catch (error) {
    console.error(
      '[everlune] gift ideas failed',
      id,
      error instanceof Error ? error.message : error,
    );
    return refuse(502, 'unavailable');
  }
};
