import {
  GIFT_BUDGETS,
  GIFT_RECIPIENTS,
  GIFT_SEEN_LIMITS,
  MESSAGE_KEYS,
} from '@everlune/invitation-core';
import { describe, expect, it } from 'vitest';
import { GIFT_SHEET_CHOICES, isComplete } from '../src/client/gift-lists';
import { loadGiftSheetLabels } from '../src/index';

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
      const keys = MESSAGE_KEYS.filter((key) => key.startsWith('gifts.form.'));
      expect(Object.keys(text)).toHaveLength(keys.length);
      for (const [key, label] of Object.entries(text)) {
        expect(label, `${locale} ${key}`).not.toBe('');
      }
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
