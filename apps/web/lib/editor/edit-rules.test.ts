import { describe, expect, it } from 'vitest';
import { emptyDraft } from './draft';
import {
  currentDraft,
  editingClosed,
  type EditSubject,
  lockedNames,
  nameRules,
  withLockedNames,
} from './edit-rules';

const at = (iso: string) => Date.parse(iso);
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

  it('locks the published names after the seventh day, at the venue', () => {
    // 17 January ends at 20:00 UTC in Dubai.
    expect(nameRules(invitation(), PUBLISHED)).toEqual({
      locked: false,
      until: { en: '17 January 2027', ar: '17 يناير 2027' },
    });
    expect(lockedNames(invitation(), at('2027-01-17T19:59:59Z'))).toBeNull();
    const names = lockedNames(invitation(), at('2027-01-17T20:00:00Z'));
    expect(names).toEqual({ bride: 'Layla Haddad', groom: 'Omar Khalil' });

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

  it('shows what guests see once closed, whatever was left unpublished', () => {
    const draft = emptyDraft();
    draft.bride.fullName = 'Sara Nasser';
    draft.event.date = '2030-01-01';
    // Published four days before the wedding, so closing comes before the names lock.
    const late = { ...invitation({ publishedAt: at('2027-06-08T12:00:00Z') }), draft };
    expect(currentDraft(late, at('2027-06-12T12:00:00Z'))).toEqual(draft);
    const closed = currentDraft(late, at('2027-06-13T12:00:00Z'));
    expect([closed.bride.fullName, closed.event.date]).toEqual(['Layla Haddad', '2027-06-12']);
  });

  it('leaves invitations sold without limits alone', () => {
    const old = invitation({ unlimitedEdits: true });
    const later = at('2028-01-01T00:00:00Z');
    expect(editingClosed(old, later)).toBe(false);
    expect(lockedNames(old, later)).toBeNull();
    expect(nameRules(old, later)).toBeNull();
  });
});
