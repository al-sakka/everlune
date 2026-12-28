import {
  GIFT_BUDGETS,
  GIFT_RECIPIENTS,
  type GiftBudget,
  type GiftIdea,
  type GiftLists,
  type GiftRecipient,
  type Invitation,
  validateInvitation,
} from '@everlune/invitation-core';
import type { GiftRequest } from '../ai/gift-ideas';
import { allow } from './auth';
import { sha256 } from './crypto';
import { wishFor } from './gift-endpoint';
import type { SqlDatabase } from './platform/types';

/**
 * Gift ideas written ahead of time: when an invitation is published, one list for each of the
 * nine answers a guest can give, so choosing a gift is instant. Lists are kept until the wishes
 * they came from change. Anything missing (the AI failed, or the invitation was published before
 * this existed) is written after the next guest who had to ask for a list live.
 */

/** Three rounds of five ideas for each answer. */
export const IDEAS_AHEAD = 15;
/** One writer at a time for each list: publishing twice does not pay twice. */
const WRITING_MS = 60 * 1000;
const DAY = 24 * 60 * 60 * 1000;
/** Rounds of writing per invitation per day, for couples who keep changing their wishes. */
export const WRITES_PER_INVITATION = 12;
/** Across the site: nine lists cost about 110 neurons of the 10,000 a day that are free. */
export const WRITES_PER_DAY = 30;

/** Raise this when the prompt changes enough to rewrite every list. */
const VERSION = 1;

export interface Published {
  readonly id: string;
  readonly invitation: Invitation;
}

interface Missing {
  readonly recipient: GiftRecipient;
  readonly budget: GiftBudget;
  readonly source: string;
}

interface Row {
  recipient: string;
  budget: string;
  source: string;
  ideas: string;
}

/** Identifies the wishes a recipient's lists are written from. */
const sourceOf = async (
  { gifts, event, locale }: Invitation,
  recipient: GiftRecipient,
): Promise<string | undefined> => {
  if (!gifts) return undefined;
  const from = JSON.stringify([VERSION, wishFor(gifts, recipient), event.timeZone, locale]);
  return (await sha256(from)).slice(0, 16);
};

/** The lists that match the couple's current wishes, and the ones still to be written. */
export const readGiftLists = async (
  db: SqlDatabase,
  { id, invitation }: Published,
): Promise<{ readonly lists: GiftLists; readonly missing: readonly Missing[] }> => {
  if (!invitation.gifts) return { lists: {}, missing: [] };
  const { results } = await db
    .prepare('SELECT recipient, budget, source, ideas FROM gift_ideas WHERE invitation_id = ?')
    .bind(id)
    .all<Row>();
  const lists: Partial<Record<GiftRecipient, Partial<Record<GiftBudget, GiftIdea[]>>>> = {};
  const missing: Missing[] = [];
  for (const recipient of GIFT_RECIPIENTS) {
    const source = (await sourceOf(invitation, recipient)) ?? '';
    for (const budget of GIFT_BUDGETS) {
      const row = results.find((r) => r.recipient === recipient && r.budget === budget);
      if (row?.source !== source) missing.push({ recipient, budget, source });
      else (lists[recipient] ??= {})[budget] = JSON.parse(row.ideas) as GiftIdea[];
    }
  }
  return { lists, missing };
};

/** Saves a list, unless the published wishes are no longer the ones it was written from. */
const saveGiftList = async (
  db: SqlDatabase,
  id: string,
  { recipient, budget, source }: Missing,
  ideas: readonly GiftIdea[],
) => {
  // Published again between the look and the write: look again.
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const row = await db
      .prepare('SELECT published FROM invitations WHERE id = ? AND published IS NOT NULL')
      .bind(id)
      .first<{ published: string }>();
    const live = row && validateInvitation(JSON.parse(row.published));
    if (!row || !live?.ok || (await sourceOf(live.value, recipient)) !== source) return;
    const { meta } = await db
      .prepare(
        `INSERT INTO gift_ideas (invitation_id, recipient, budget, source, ideas)
         SELECT id, ?, ?, ?, ? FROM invitations WHERE id = ? AND published = ?
         ON CONFLICT (invitation_id, recipient, budget)
         DO UPDATE SET source = excluded.source, ideas = excluded.ideas`,
      )
      .bind(recipient, budget, source, JSON.stringify(ideas), id, row.published)
      .run();
    if (meta.changes > 0) return;
  }
};

/** Writes the lists that are missing. Each is saved as it arrives, so a failure costs only one. */
export const writeGiftLists = async (
  db: SqlDatabase,
  published: Published,
  suggest: (request: GiftRequest) => Promise<GiftIdea[]>,
  now: number,
): Promise<void> => {
  const { id, invitation } = published;
  const { gifts } = invitation;
  if (!gifts) return;
  // Each list has its own lock: another writer may be part of the way through the same ones.
  const { missing: unwritten } = await readGiftLists(db, published);
  const locks = await Promise.all(
    unwritten.map(({ recipient, budget, source }) =>
      allow(db, `gifts-writing:${id}:${recipient}:${budget}:${source}`, 1, WRITING_MS, now),
    ),
  );
  const missing = unwritten.filter((_, index) => locks[index]);
  if (missing.length === 0) return;
  const allowed =
    (await allow(db, `gifts-writes:${id}`, WRITES_PER_INVITATION, DAY, now)) &&
    (await allow(db, 'gifts-writes', WRITES_PER_DAY, DAY, now));
  if (!allowed) return;
  await Promise.all(
    missing.map(async (list) => {
      const { recipient, budget } = list;
      try {
        const ideas = await suggest({
          recipient,
          budget,
          count: IDEAS_AHEAD,
          seen: [],
          wish: wishFor(gifts, recipient),
          timeZone: invitation.event.timeZone,
          locale: invitation.locale,
        });
        await saveGiftList(db, id, list, ideas);
      } catch (error) {
        console.error(
          '[everlune] gift list not written',
          id,
          recipient,
          budget,
          error instanceof Error ? error.message : error,
        );
      }
    }),
  );
};
