import { validateInvitation } from '@everlune/invitation-core';
import { describe, expect, it } from 'vitest';
import { BROKEN_INVITATION, SAMPLES } from '../src/index';

describe('samples', () => {
  it.each(SAMPLES.map((s) => [s.id, s] as const))('%s is a valid invitation', (_, sample) => {
    const result = validateInvitation(sample.invitation);
    if (!result.ok) throw new Error(result.error.message);
    expect(result.value.id).toBe(sample.invitation.id);
  });

  it('uses unique sample ids and invitation slugs', () => {
    expect(new Set(SAMPLES.map((s) => s.id)).size).toBe(SAMPLES.length);
    expect(new Set(SAMPLES.map((s) => s.invitation.id)).size).toBe(SAMPLES.length);
  });

  it('covers both locales', () => {
    expect(new Set(SAMPLES.map((s) => s.invitation.locale))).toEqual(new Set(['en', 'ar']));
  });

  it('keeps the broken invitation broken', () => {
    const result = validateInvitation(BROKEN_INVITATION);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.issues.map((i) => i.path).sort()).toEqual([
        'couple.partner1.fullName',
        'event.date',
        'sections.0.data.action.url',
      ]);
    }
  });
});
