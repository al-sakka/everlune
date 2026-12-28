import type { GiftLists } from '@everlune/invitation-core';

/*
 * Mirrors of the choices and limits in invitation-core (schemas/gifts.ts), kept here so the
 * guest's download stays free of the schema library; a unit test keeps the two in step.
 */
export const GIFT_SHEET_CHOICES = {
  recipients: ['partner1', 'partner2', 'both'],
  budgets: ['small', 'medium', 'special'],
  seen: 20,
} as const;

/** Without the lists in this time, the sheet asks for one when the guest presses the button. */
const TIMEOUT_MS = 8000;

/** The gift ideas already written for this invitation; empty when they cannot be had. */
export const fetchGiftLists = async (endpoint: string): Promise<GiftLists> => {
  try {
    const response = await fetch(endpoint, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    return response.ok ? ((await response.json()) as GiftLists) : {};
  } catch {
    return {};
  }
};

/** Whether every answer a guest can give has its list. */
export const isComplete = (lists: GiftLists): boolean =>
  GIFT_SHEET_CHOICES.recipients.every((recipient) =>
    GIFT_SHEET_CHOICES.budgets.every((budget) => lists[recipient]?.[budget]),
  );
