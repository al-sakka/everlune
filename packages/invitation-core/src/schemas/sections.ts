import { z } from 'zod';
import { imageAssetSchema } from './image';
import { email, httpsUrl, isoDate, phone, text, timeOfDay } from './primitives';

/**
 * Section contracts. Each section separates `data` (customer content) from
 * `options` (presentation switches). Both default to `{}` so derivable sections can
 * be declared with just `{ "type": "countdown" }`.
 */

const visible = z.boolean().default(true);

export const heroSectionSchema = z.strictObject({
  type: z.literal('hero'),
  visible,
  data: z
    .strictObject({
      image: imageAssetSchema.optional(),
      tagline: text({ max: 160 }).optional(),
    })
    .prefault({}),
  options: z
    .strictObject({
      showDate: z.boolean().default(true),
      showVenue: z.boolean().default(false),
    })
    .prefault({}),
});

const partnerProfileSchema = z.strictObject({
  photo: imageAssetSchema.optional(),
  bio: text({ max: 400, multiline: true }).optional(),
});

export const coupleSectionSchema = z.strictObject({
  type: z.literal('couple'),
  visible,
  data: z
    .strictObject({
      intro: text({ max: 600, multiline: true }).optional(),
      partner1: partnerProfileSchema.prefault({}),
      partner2: partnerProfileSchema.prefault({}),
    })
    .prefault({}),
  options: z.strictObject({}).prefault({}),
});

export const storySectionSchema = z.strictObject({
  type: z.literal('story'),
  visible,
  data: z.strictObject({
    title: text({ max: 80 }).optional(),
    /**
     * The two of you as children, side by side: opens the story, with the paragraphs beneath.
     * Typically generated from each partner's childhood photo (apps/web/lib/ai).
     */
    childhood: imageAssetSchema.optional(),
    paragraphs: z
      .array(text({ max: 1200, multiline: true }))
      .min(1)
      .max(8),
    milestones: z
      .array(
        z.strictObject({
          label: text({ max: 40 }),
          title: text({ max: 80 }),
          text: text({ max: 400, multiline: true }).optional(),
          /** A moment in the couple's timeline, e.g. a childhood photo that opens the story. */
          photo: imageAssetSchema.optional(),
        }),
      )
      .max(12)
      .default([]),
  }),
  options: z.strictObject({}).prefault({}),
});

export const countdownSectionSchema = z.strictObject({
  type: z.literal('countdown'),
  visible,
  data: z.strictObject({ title: text({ max: 80 }).optional() }).prefault({}),
  options: z.strictObject({ showSeconds: z.boolean().default(false) }).prefault({}),
});

export const detailsSectionSchema = z.strictObject({
  type: z.literal('details'),
  visible,
  data: z
    .strictObject({
      title: text({ max: 80 }).optional(),
      dressCode: text({ max: 120 }).optional(),
      notes: text({ max: 600, multiline: true }).optional(),
    })
    .prefault({}),
  options: z
    .strictObject({
      showEndTime: z.boolean().default(true),
      showCalendarLink: z.boolean().default(true),
    })
    .prefault({}),
});

export const locationSectionSchema = z.strictObject({
  type: z.literal('location'),
  visible,
  data: z
    .strictObject({
      title: text({ max: 80 }).optional(),
      directions: text({ max: 600, multiline: true }).optional(),
    })
    .prefault({}),
  options: z.strictObject({ showMapLink: z.boolean().default(true) }).prefault({}),
});

export const gallerySectionSchema = z.strictObject({
  type: z.literal('gallery'),
  visible,
  data: z.strictObject({
    title: text({ max: 80 }).optional(),
    images: z.array(imageAssetSchema).min(1).max(24),
  }),
  options: z.strictObject({}).prefault({}),
});

export const scheduleSectionSchema = z.strictObject({
  type: z.literal('schedule'),
  visible,
  data: z.strictObject({
    title: text({ max: 80 }).optional(),
    items: z
      .array(
        z.strictObject({
          time: timeOfDay,
          title: text({ max: 80 }),
          description: text({ max: 240 }).optional(),
        }),
      )
      .min(1)
      .max(20),
  }),
  options: z.strictObject({}).prefault({}),
});

/** Most guests one reply can bring (themselves included) for the built-in reply form. */
export const RSVP_MAX_GUESTS = 20;

export const rsvpActionSchema = z.discriminatedUnion('kind', [
  // Guests reply in the invitation itself; the host stores the replies (see RenderContext rsvp).
  z.strictObject({
    kind: z.literal('form'),
    maxGuests: z.number().int().min(1).max(RSVP_MAX_GUESTS),
  }),
  z.strictObject({ kind: z.literal('link'), url: httpsUrl }),
  z.strictObject({ kind: z.literal('email'), email }),
  z.strictObject({ kind: z.literal('phone'), phone }),
  z.strictObject({
    kind: z.literal('whatsapp'),
    phone,
    message: text({ max: 300 }).optional(),
  }),
]);

export const rsvpSectionSchema = z.strictObject({
  type: z.literal('rsvp'),
  visible,
  data: z.strictObject({
    title: text({ max: 80 }).optional(),
    message: text({ max: 400, multiline: true }).optional(),
    deadline: isoDate.optional(),
    action: rsvpActionSchema,
  }),
  options: z.strictObject({}).prefault({}),
});

export const closingSectionSchema = z.strictObject({
  type: z.literal('closing'),
  visible,
  data: z
    .strictObject({
      message: text({ max: 600, multiline: true }).optional(),
      signature: text({ max: 120 }).optional(),
    })
    .prefault({}),
  options: z.strictObject({}).prefault({}),
});

export const sectionSchema = z.discriminatedUnion('type', [
  heroSectionSchema,
  coupleSectionSchema,
  storySectionSchema,
  countdownSectionSchema,
  detailsSectionSchema,
  locationSectionSchema,
  gallerySectionSchema,
  scheduleSectionSchema,
  rsvpSectionSchema,
  closingSectionSchema,
]);

export type SectionInput = z.input<typeof sectionSchema>;
export type Section = z.output<typeof sectionSchema>;
export type SectionOf<T extends Section['type']> = Extract<Section, { type: T }>;
export type RsvpAction = z.output<typeof rsvpActionSchema>;
