import { z } from 'zod';
import { text } from './primitives';
import { RSVP_MAX_GUESTS } from './sections';

/**
 * The built-in reply form's wire format: what a guest's browser sends to the host's reply
 * endpoint and what comes back. Shared by the form (invitation-react) and the host so both
 * enforce the same rules.
 */

export const RSVP_NAME_MAX = 80;
export const RSVP_NOTE_MAX = 300;
export const RSVP_PHONE_MAX = 24;

/** A phone number as guests type it: digits with optional +, spaces, dashes and brackets. */
export const RSVP_PHONE_PATTERN = /^\+?[\d\s()-]{6,24}$/;

/** Identifies a guest's earlier reply so a second send updates it instead of adding a row. */
export const rsvpToken = z.string().regex(/^[A-Za-z0-9_-]{20,64}$/);

const optionalText = (max: number, multiline = false) =>
  z
    .string()
    .max(max * 2)
    .transform((value) => value.trim())
    .pipe(z.union([z.literal(''), text({ max, multiline })]))
    .optional();

export const rsvpReplySchema = z
  .strictObject({
    token: rsvpToken.optional(),
    attending: z.boolean(),
    name: text({ max: RSVP_NAME_MAX }),
    /** People coming, the guest included: 0 when declining. */
    guests: z.number().int().min(0).max(RSVP_MAX_GUESTS),
    phone: optionalText(RSVP_PHONE_MAX).refine(
      (value) => !value || RSVP_PHONE_PATTERN.test(value),
      { error: 'Must be a phone number' },
    ),
    note: optionalText(RSVP_NOTE_MAX, true),
    /** Left empty by people; bots that fill every field are dropped silently. */
    website: z.string().max(200).optional(),
  })
  .refine((reply) => (reply.attending ? reply.guests >= 1 : reply.guests === 0), {
    error: 'Guests must be at least 1 when attending, and 0 when declining',
    path: ['guests'],
  });

export type RsvpReply = z.output<typeof rsvpReplySchema>;

/** Why the host turned a reply away; the form shows a matching message. */
export type RsvpRefusal = 'invalid' | 'closed' | 'busy' | 'unavailable';

export type RsvpResponse =
  | { readonly ok: true; readonly token: string; readonly demo?: true }
  | { readonly ok: false; readonly error: RsvpRefusal };
