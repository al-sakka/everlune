import { z } from 'zod';
import { text } from './primitives';

/**
 * What the couple would love to receive. The engine only carries it: the host turns it into
 * gift ideas for guests, and labels each interest in its own words. An id is stored in
 * published invitations, so ids are only ever added.
 */
export const GIFT_INTERESTS = [
  // The kind of gift
  'practical',
  'handmade',
  'personalised',
  'elegant',
  'experiences',
  // What someone loves
  'coffee',
  'cooking',
  'reading',
  'music',
  'sport',
  'travel',
  'outdoors',
  'photography',
  'gaming',
  'technology',
  'art',
  'fashion',
  'jewellery',
  'watches',
  'perfume',
  'self-care',
  // A home together
  'kitchen',
  'tableware',
  'bedding',
  'decor',
  'appliances',
  'smart-home',
  'plants',
  'hosting',
] as const;

export type GiftInterest = (typeof GIFT_INTERESTS)[number];

export const GIFT_NOTE_MAX = 200;

const giftWishSchema = z
  .strictObject({
    interests: z.array(z.enum(GIFT_INTERESTS)).max(GIFT_INTERESTS.length).default([]),
    /** Anything else worth knowing, e.g. "already has an espresso machine". */
    note: text({ max: GIFT_NOTE_MAX, multiline: true }).optional(),
  })
  .prefault({});

export const giftsSchema = z.strictObject({
  partner1: giftWishSchema,
  partner2: giftWishSchema,
  /** For the two of them, and the home they are starting. */
  home: giftWishSchema,
});

export type GiftWish = z.output<typeof giftWishSchema>;
export type Gifts = z.output<typeof giftsSchema>;

/*
 * The wire format between the gift sheet (invitation-react) and the host's endpoint
 * (`RenderContext.giftsUrl`).
 */

/** Who a gift is for: partner1 is the bride, partner2 the groom. */
export const GIFT_RECIPIENTS = ['partner1', 'partner2', 'both'] as const;
export type GiftRecipient = (typeof GIFT_RECIPIENTS)[number];

/** Sizes of gift rather than amounts: guests pay in many currencies. */
export const GIFT_BUDGETS = ['small', 'medium', 'special'] as const;
export type GiftBudget = (typeof GIFT_BUDGETS)[number];

export interface GiftIdea {
  readonly name: string;
  /** Why it suits them. */
  readonly reason: string;
}

type ListsByBudget = Readonly<Partial<Record<GiftBudget, readonly GiftIdea[]>>>;
/** The ideas written ahead for each answer; an answer without a list has to ask for one. */
export type GiftLists = Readonly<Partial<Record<GiftRecipient, ListsByBudget>>>;

/** Ideas a guest has already seen and does not want again: how many are sent, and how long. */
export const GIFT_SEEN_LIMITS = { count: 20, length: 80 } as const;

export type GiftRefusal = 'invalid' | 'unavailable' | 'busy';
export type GiftResponse =
  | { readonly ok: true; readonly ideas: readonly GiftIdea[] }
  | { readonly ok: false; readonly error: GiftRefusal };
