import {
  type RenderContext,
  type RsvpRefusal,
  type RsvpResponse,
  rsvpReplySchema,
} from '@everlune/invitation-core';
import { allow } from './auth';
import { randomToken } from './crypto';
import type { SqlDatabase } from './platform/types';
import { saveReply } from './rsvps';

/**
 * Receives a guest's reply from an invitation's RSVP form (POST /i/<slug>/rsvp). Kept apart
 * from the route so every rule is unit-tested: only published invitations that use the form,
 * only until the celebration ends, within the couple's party-size limit, rate-limited per
 * address, and bots that fill the hidden field get a convincing "thank you" and nothing saved.
 */

/** Replies per address per invitation per hour: a family on one Wi-Fi, never a script. */
export const REPLIES_PER_HOUR = 30;
const HOUR = 60 * 60 * 1000;
/** Replies stay open until 12 hours after the start when the end time is not known. */
const DEFAULT_LENGTH_MS = 12 * HOUR;

/** What a published invitation allows: its form's limit and when replies close. */
export interface ReplySettings {
  readonly invitationId: string;
  readonly maxGuests: number;
  readonly closesAt: number;
}

/** The form's settings from a prepared invitation, or undefined when it has no reply form. */
export const replySettingsOf = (
  invitationId: string,
  context: RenderContext,
): ReplySettings | undefined => {
  const rsvp = context.sections.find((section) => section.type === 'rsvp');
  if (rsvp?.type !== 'rsvp' || rsvp.action.kind !== 'form') return undefined;
  const { startsAt, endsAt } = context.event;
  return {
    invitationId,
    maxGuests: rsvp.action.maxGuests,
    closesAt: endsAt ?? startsAt + DEFAULT_LENGTH_MS,
  };
};

export interface ReplyRequest {
  readonly db: SqlDatabase;
  /** The invitation's settings, or undefined when it is not published or has no form. */
  readonly settings: ReplySettings | undefined;
  readonly body: unknown;
  readonly address: string;
  readonly now: number;
}

export interface ReplyOutcome {
  readonly status: number;
  readonly body: RsvpResponse;
}

const refuse = (status: number, error: RsvpRefusal): ReplyOutcome => ({
  status,
  body: { ok: false, error },
});

export const receiveReply = async ({
  db,
  settings,
  body,
  address,
  now,
}: ReplyRequest): Promise<ReplyOutcome> => {
  const parsed = rsvpReplySchema.safeParse(body);
  if (!parsed.success) return refuse(400, 'invalid');
  const reply = parsed.data;
  // Bots fill every field: thank them and keep nothing.
  if (reply.website) return { status: 200, body: { ok: true, token: randomToken() } };
  if (!settings) return refuse(404, 'unavailable');
  if (now > settings.closesAt) return refuse(409, 'closed');
  if (reply.guests > settings.maxGuests) return refuse(400, 'invalid');
  if (!(await allow(db, `rsvp:${settings.invitationId}:${address}`, REPLIES_PER_HOUR, HOUR, now))) {
    return refuse(429, 'busy');
  }
  const saved = await saveReply(db, { invitationId: settings.invitationId, reply, now });
  if (saved.status === 'full') return refuse(409, 'closed');
  return { status: 200, body: { ok: true, token: saved.token } };
};
