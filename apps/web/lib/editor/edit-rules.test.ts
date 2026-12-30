import { describe, expect, it } from 'vitest';
import { emptyDraft } from './draft';
import {
  editingClosed,
  type EditSubject,
  lockedNames,
  nameRules,
  withLockedNames,
} from './edit-rules';

const at = (iso: string) => Date.parse(iso);
const DAY = 24 * 60 * 60 * 1000;
const PUBLISHED = at('2027-01-10T12:00:00Z');

const invitation = (overrides: Partial<EditSubject> = {}): EditSubject => ({
  publishedAt: PUBLISHED,
  unlimitedEdits: false,
  published: {
    bride: 'Layla Haddad',
    groom: 'Omar Khalil',
    date: '2027-06-12',
    timeZone: 'Asia/Dubai',
  },
  ...overrides,
});

describe('editing limits', () => {
  it('has none before the first publish, however long that takes', () => {
    const draft = invitation({ publishedAt: null, published: null });
    const later = at('2040-01-01T00:00:00Z');
    expect(editingClosed(draft, later)).toBe(false);
    expect(lockedNames(draft, later)).toBeNull();
    expect(nameRules(draft, later)).toEqual({ locked: false, until: null });
  });

  it('locks the published names 7 days after publishing', () => {
    expect(lockedNames(invitation(), PUBLISHED + 7 * DAY - 1)).toBeNull();
    const names = lockedNames(invitation(), PUBLISHED + 7 * DAY);
    expect(names).toEqual({ bride: 'Layla Haddad', groom: 'Omar Khalil' });
    expect(nameRules(invitation(), PUBLISHED)).toEqual({ locked: false, until: '17 January 2027' });

    const draft = emptyDraft();
    draft.bride.fullName = 'Sara Nasser';
    draft.event.venueName = 'A new venue';
    const kept = withLockedNames(draft, names);
    expect([kept.bride.fullName, kept.groom.fullName]).toEqual(['Layla Haddad', 'Omar Khalil']);
    expect(kept.event.venueName).toBe('A new venue');
    expect(withLockedNames(draft, null)).toBe(draft);
  });

  it('closes when the wedding day ends at the venue', () => {
    // Midnight in Dubai is 20:00 UTC.
    expect(editingClosed(invitation(), at('2027-06-12T19:59:59Z'))).toBe(false);
    expect(editingClosed(invitation(), at('2027-06-12T20:00:00Z'))).toBe(true);
  });

  it('leaves invitations sold without limits alone', () => {
    const old = invitation({ unlimitedEdits: true });
    const later = at('2028-01-01T00:00:00Z');
    expect(editingClosed(old, later)).toBe(false);
    expect(lockedNames(old, later)).toBeNull();
    expect(nameRules(old, later)).toBeNull();
  });
});
