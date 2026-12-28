import { GIFT_BUDGETS, GIFT_RECIPIENTS, GIFT_SEEN_LIMITS } from '@everlune/invitation-core';
import { describe, expect, it } from 'vitest';
import { GIFT_SHEET_CHOICES } from '../src/client/GiftSheet';
import { isComplete } from '../src/client/gift-lists';
import { GIFT_SHEET_KEYS, loadGiftSheetLabels } from '../src/index';

describe('gift sheet', () => {
  it('offers exactly what the host’s endpoint accepts', () => {
    expect(GIFT_SHEET_CHOICES).toEqual({
      recipients: GIFT_RECIPIENTS,
      budgets: GIFT_BUDGETS,
      seen: GIFT_SEEN_LIMITS.count,
    });
  });

  it('has its text in every language', async () => {
    for (const locale of ['en', 'ar'] as const) {
      const text = await loadGiftSheetLabels(locale);
      for (const key of GIFT_SHEET_KEYS) expect(text[key], `${locale} ${key}`).not.toBe('');
    }
  });

  it('asks again for lists until all nine are written', () => {
    const budgets = Object.fromEntries(GIFT_BUDGETS.map((budget) => [budget, []]));
    const all = Object.fromEntries(GIFT_RECIPIENTS.map((recipient) => [recipient, budgets]));
    expect(isComplete({})).toBe(false);
    expect(isComplete({ ...all, both: { small: [] } })).toBe(false);
    expect(isComplete(all)).toBe(true);
  });
});
