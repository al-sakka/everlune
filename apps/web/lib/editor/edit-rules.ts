import { dateFormat, inBoth, type Words } from '../language';
import { dateIn } from './dates';
import { type Draft, readDraft } from './draft';

/**
 * What a couple may still change, so that one payment covers one wedding rather than a different
 * couple each time:
 *
 *  - Before the first publish: everything, for as long as they like.
 *  - Names: until the end of the day NAME_EDIT_DAYS after the first publish, to put mistakes right.
 *  - Everything else: until the published wedding day is over at the venue. The day itself can
 *    move until then.
 *
 * Decided by the server's clock and what is published, never by the draft or the browser.
 * Invitations paid for before these rules (`unlimitedEdits`, migration 0011) have no limits.
 */

export const NAME_EDIT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;

export interface CoupleFullNames {
  readonly bride: string;
  readonly groom: string;
}

/** The parts of the published invitation the rules go by. */
export interface PublishedFacts extends CoupleFullNames {
  /** The wedding day, `YYYY-MM-DD`, at the venue. */
  readonly date: string;
  readonly timeZone: string;
}

export interface EditSubject {
  readonly publishedAt: number | null;
  readonly unlimitedEdits: boolean;
  readonly published: PublishedFacts | null;
}

/** Whether the wedding day is over, and with it all editing. */
export const editingClosed = (invitation: EditSubject, now: number): boolean => {
  const { published, unlimitedEdits } = invitation;
  return !unlimitedEdits && published !== null && dateIn(published.timeZone, now) > published.date;
};

/** A moment on the last day the names can change; null while unpublished, or without limits. */
const lastNameDay = ({ publishedAt, unlimitedEdits }: EditSubject): number | null =>
  unlimitedEdits || publishedAt === null ? null : publishedAt + NAME_EDIT_DAYS * DAY_MS;

/** The names the invitation must keep: the published ones, once locked or closed. */
export const lockedNames = (invitation: EditSubject, now: number): CoupleFullNames | null => {
  const { published } = invitation;
  const last = lastNameDay(invitation);
  if (last === null || !published) return null;
  const over = dateIn(published.timeZone, now) > dateIn(published.timeZone, last);
  if (!over && !editingClosed(invitation, now)) return null;
  return { bride: published.bride, groom: published.groom };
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

/**
 * The stored draft as the rules leave it: with the names it must keep and, once editing is closed,
 * the wedding day guests see. Use it wherever a draft is shown or published.
 */
export const currentDraft = (
  invitation: EditSubject & { readonly draft: unknown },
  now: number,
): Draft => {
  const draft = withLockedNames(readDraft(invitation.draft), lockedNames(invitation, now));
  const { published } = invitation;
  return published && editingClosed(invitation, now)
    ? { ...draft, event: { ...draft.event, date: published.date } }
    : draft;
};

/** What the editor tells the couple about their names. */
export interface NameRules {
  readonly locked: boolean;
  /** The last day to change them, in words; null before the first publish. */
  readonly until: Words | null;
}

/** Null for an invitation without limits. */
export const nameRules = (invitation: EditSubject, now: number): NameRules | null => {
  if (invitation.unlimitedEdits) return null;
  const last = lastNameDay(invitation);
  return {
    locked: lockedNames(invitation, now) !== null,
    until:
      last === null
        ? null
        : inBoth((language) =>
            dateFormat(language, {
              dateStyle: 'long',
              timeZone: invitation.published?.timeZone ?? 'UTC',
            }).format(last),
          ),
  };
};
