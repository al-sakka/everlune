import type { Draft } from './draft';

/**
 * What a couple may still change, so that one payment covers one wedding rather than a different
 * couple each time:
 *
 *  - Before the first publish: everything, for as long as they like.
 *  - Names: for NAME_EDIT_DAYS after the first publish, to put mistakes right.
 *  - Everything else: until the published wedding day is over at the venue. The day itself can
 *    move until then.
 *
 * Decided by the server's clock and what is published, never by the draft or the browser.
 * Invitations paid for before these rules (`unlimitedEdits`, migration 0011) have no limits.
 */

export const NAME_EDIT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The parts of the published invitation the rules go by. */
export interface PublishedFacts {
  readonly bride: string;
  readonly groom: string;
  /** The wedding day, `YYYY-MM-DD`, at the venue. */
  readonly date: string;
  readonly timeZone: string;
}

export interface EditSubject {
  readonly publishedAt: number | null;
  readonly unlimitedEdits: boolean;
  readonly published: PublishedFacts | null;
}

/** The calendar date (`YYYY-MM-DD`) of a moment in a time zone. */
const dateIn = (timeZone: string, moment: number): string => {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

/** Whether the wedding day is over, and with it all editing. */
export const editingClosed = (invitation: EditSubject, now: number): boolean => {
  const { published, unlimitedEdits } = invitation;
  return !unlimitedEdits && published !== null && dateIn(published.timeZone, now) > published.date;
};

/** When the names lock (epoch milliseconds); null while unpublished, or without limits. */
export const namesLockAt = ({ publishedAt, unlimitedEdits }: EditSubject): number | null =>
  unlimitedEdits || publishedAt === null ? null : publishedAt + NAME_EDIT_DAYS * DAY_MS;

export interface CoupleFullNames {
  readonly bride: string;
  readonly groom: string;
}

/** The names the invitation must keep, once they are locked. */
export const lockedNames = (invitation: EditSubject, now: number): CoupleFullNames | null => {
  const lockAt = namesLockAt(invitation);
  if (lockAt === null || now < lockAt || !invitation.published) return null;
  const { bride, groom } = invitation.published;
  return { bride, groom };
};

/** The draft with the names it must keep, if they are locked. */
export const withLockedNames = (draft: Draft, names: CoupleFullNames | null): Draft =>
  names
    ? {
        ...draft,
        bride: { ...draft.bride, fullName: names.bride },
        groom: { ...draft.groom, fullName: names.groom },
      }
    : draft;

/** What the editor tells the couple about their names. */
export interface NameRules {
  readonly locked: boolean;
  /** The last day to change them, in words; null before the first publish. */
  readonly until: string | null;
}

/** Null for an invitation without limits. */
export const nameRules = (invitation: EditSubject, now: number): NameRules | null => {
  if (invitation.unlimitedEdits) return null;
  const lockAt = namesLockAt(invitation);
  return {
    locked: lockedNames(invitation, now) !== null,
    until:
      lockAt === null
        ? null
        : new Intl.DateTimeFormat('en-GB', {
            dateStyle: 'long',
            timeZone: invitation.published?.timeZone ?? 'UTC',
          }).format(lockAt),
  };
};
