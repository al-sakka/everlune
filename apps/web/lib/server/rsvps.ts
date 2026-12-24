import type { RsvpReply } from '@everlune/invitation-core';
import { randomId, randomToken, sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

/**
 * Guests' replies to the built-in RSVP form (migrations/0004_rsvps.sql). A reply is keyed by
 * a random token its browser keeps: sending again with the token updates the same row, so a
 * guest who changes their mind never counts twice.
 */

/** More replies than any wedding needs: a guard against a script filling an invitation. */
export const MAX_REPLIES_PER_INVITATION = 2000;

export interface RsvpRecord {
  readonly id: string;
  readonly name: string;
  readonly attending: boolean;
  readonly guests: number;
  readonly phone: string | null;
  readonly note: string | null;
  readonly createdAt: number;
  readonly updatedAt: number;
}

interface Row {
  id: string;
  name: string;
  attending: number;
  guests: number;
  phone: string | null;
  note: string | null;
  created_at: number;
  updated_at: number;
}

const record = (row: Row): RsvpRecord => ({
  id: row.id,
  name: row.name,
  attending: row.attending === 1,
  guests: row.guests,
  phone: row.phone,
  note: row.note,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export type SaveResult =
  { readonly status: 'saved'; readonly token: string } | { readonly status: 'full' };

/** Saves a reply: updates the guest's earlier one (by token) or adds a new row. */
export const saveReply = async (
  db: SqlDatabase,
  { invitationId, reply, now }: { invitationId: string; reply: RsvpReply; now: number },
): Promise<SaveResult> => {
  const values = [
    reply.name,
    reply.attending ? 1 : 0,
    reply.attending ? reply.guests : 0,
    reply.phone === undefined || reply.phone === '' ? null : reply.phone,
    reply.note === undefined || reply.note === '' ? null : reply.note,
  ] as const;
  if (reply.token) {
    const updated = await db
      .prepare(
        `UPDATE rsvps SET name = ?, attending = ?, guests = ?, phone = ?, note = ?, updated_at = ?
         WHERE token_hash = ? AND invitation_id = ?`,
      )
      .bind(...values, now, await sha256(reply.token), invitationId)
      .run();
    if (updated.meta.changes > 0) return { status: 'saved', token: reply.token };
    // An unknown token (the couple removed the reply, or another invitation's): a new reply.
  }
  const count = await db
    .prepare('SELECT COUNT(*) AS n FROM rsvps WHERE invitation_id = ?')
    .bind(invitationId)
    .first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_REPLIES_PER_INVITATION) return { status: 'full' };
  const token = randomToken();
  await db
    .prepare(
      `INSERT INTO rsvps (id, invitation_id, token_hash, name, attending, guests, phone, note,
       created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(randomId(16), invitationId, await sha256(token), ...values, now, now)
    .run();
  return { status: 'saved', token };
};

/** An invitation's replies, most recent first. */
export const listReplies = async (db: SqlDatabase, invitationId: string) => {
  const { results } = await db
    .prepare(
      `SELECT id, name, attending, guests, phone, note, created_at, updated_at FROM rsvps
       WHERE invitation_id = ? ORDER BY updated_at DESC`,
    )
    .bind(invitationId)
    .all<Row>();
  return results.map(record);
};

/** Removes one reply (the couple's call: a duplicate, a test). True when a row went. */
export const deleteReply = async (db: SqlDatabase, invitationId: string, id: string) => {
  const result = await db
    .prepare('DELETE FROM rsvps WHERE id = ? AND invitation_id = ?')
    .bind(id, invitationId)
    .run();
  return result.meta.changes > 0;
};

export interface ReplyTotals {
  /** People coming, guests' companions included. */
  readonly coming: number;
  /** Replies saying yes (households). */
  readonly accepted: number;
  readonly declined: number;
  readonly replies: number;
}

export const totalsOf = (replies: readonly Pick<RsvpRecord, 'attending' | 'guests'>[]) =>
  replies.reduce<ReplyTotals>(
    (sum, reply) => ({
      coming: sum.coming + (reply.attending ? reply.guests : 0),
      accepted: sum.accepted + (reply.attending ? 1 : 0),
      declined: sum.declined + (reply.attending ? 0 : 1),
      replies: sum.replies + 1,
    }),
    { coming: 0, accepted: 0, declined: 0, replies: 0 },
  );

/** Totals for each of an account's invitations, for the "My invitations" list. */
export const totalsByInvitation = async (
  db: SqlDatabase,
  ownerId: string,
): Promise<ReadonlyMap<string, ReplyTotals>> => {
  const { results } = await db
    .prepare(
      `SELECT r.invitation_id AS id,
         SUM(CASE WHEN r.attending = 1 THEN r.guests ELSE 0 END) AS coming,
         SUM(r.attending) AS accepted,
         SUM(1 - r.attending) AS declined,
         COUNT(*) AS replies
       FROM rsvps r JOIN invitations i ON i.id = r.invitation_id
       WHERE i.owner_id = ? GROUP BY r.invitation_id`,
    )
    .bind(ownerId)
    .all<{ id: string; coming: number; accepted: number; declined: number; replies: number }>();
  return new Map(
    results.map((row) => [
      row.id,
      { coming: row.coming, accepted: row.accepted, declined: row.declined, replies: row.replies },
    ]),
  );
};
