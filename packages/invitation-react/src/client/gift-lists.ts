import { GIFT_BUDGETS, GIFT_RECIPIENTS, type GiftLists } from '@everlune/invitation-core';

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
  GIFT_RECIPIENTS.every((recipient) => GIFT_BUDGETS.every((budget) => lists[recipient]?.[budget]));
