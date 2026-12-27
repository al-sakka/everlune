import { z } from 'zod';
import { SUPPORTED_LOCALES } from '../localization/locales';
import { giftsSchema } from './gifts';
import { sectionSchema } from './sections';
import { invitationThemeSchema } from './theme';
import { httpsUrl, isoDate, slug, text, timeOfDay, timeZone, versionSpec } from './primitives';

/** Current invitation document schema version. Bump together with a migration. */
export const INVITATION_SCHEMA_VERSION = 1;

export const localeSchema = z.enum(SUPPORTED_LOCALES);

export const personSchema = z.strictObject({
  fullName: text({ max: 120 }),
  /** Shorter form used in large display typography (e.g. first name only). */
  displayName: text({ max: 60 }).optional(),
  /** Family line, e.g. "Daughter of Mr. & Mrs. Haddad". Common in Arabic invitations. */
  family: text({ max: 160 }).optional(),
});

export const venueSchema = z.strictObject({
  name: text({ max: 120 }),
  address: text({ max: 300, multiline: true }),
  /** Link to a map provider. Optional; a search link is derived from the address otherwise. */
  mapUrl: httpsUrl.optional(),
});

export const eventSchema = z
  .strictObject({
    /** Wall-clock date at the venue. */
    date: isoDate,
    startTime: timeOfDay,
    endTime: timeOfDay.optional(),
    /** IANA zone of the venue. Used for the countdown and calendar export. */
    timeZone,
    venue: venueSchema,
  })
  .refine((event) => event.endTime === undefined || event.endTime !== event.startTime, {
    error: 'End time must differ from start time',
    path: ['endTime'],
  });

export const invitationSettingsSchema = z
  .strictObject({
    /**
     * Motion preference chosen by the customer. The guest's OS-level
     * `prefers-reduced-motion` setting is always honoured on top of this.
     */
    motion: z.enum(['full', 'reduced', 'none']).default('full'),
    /** `native` uses Arabic-Indic digits for Arabic; `latin` forces 0-9. */
    numerals: z.enum(['native', 'latin']).default('native'),
    /** Whether the host may credit itself (with a link) on the last scene. */
    credit: z.boolean().default(true),
  })
  .prefault({});

export const invitationSchema = z
  .strictObject({
    schemaVersion: z.literal(INVITATION_SCHEMA_VERSION),
    id: slug,
    template: z.strictObject({
      id: slug,
      /** Pin to a major line (`"1"`) or exact release (`"1.2.0"`). Latest when omitted. */
      version: versionSpec.optional(),
    }),
    locale: localeSchema,
    couple: z.strictObject({
      partner1: personSchema,
      partner2: personSchema,
    }),
    event: eventSchema,
    sections: z.array(sectionSchema).max(20).default([]),
    /** What the couple would love to receive. Without it, guests are offered no gift ideas. */
    gifts: giftsSchema.optional(),
    theme: invitationThemeSchema,
    settings: invitationSettingsSchema,
  })
  .superRefine((invitation, ctx) => {
    const seen = new Set<string>();
    invitation.sections.forEach((section, index) => {
      if (seen.has(section.type)) {
        ctx.addIssue({
          code: 'custom',
          message: `Section "${section.type}" appears more than once`,
          path: ['sections', index, 'type'],
        });
      }
      seen.add(section.type);
    });
  });

/** Shape accepted from storage/editors (defaults not yet applied). */
export type InvitationInput = z.input<typeof invitationSchema>;
/** Validated, normalised invitation. */
export type Invitation = z.output<typeof invitationSchema>;
export type Person = z.output<typeof personSchema>;
