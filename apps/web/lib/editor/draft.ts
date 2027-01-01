import { GIFT_INTERESTS, type GiftInterest, RSVP_MAX_GUESTS } from '@everlune/invitation-core';
import { z } from 'zod';
import { DEFAULT_LANGUAGE, type Language, LANGUAGES, type Words } from '../language';
import { type Look, TEMPLATE_IDS } from '../showcase-templates';

/**
 * The editor's working copy of an invitation: exactly what the form edits, as the customer
 * typed it (strings, possibly empty or invalid). It is saved as they go and only becomes an
 * invitation document, validated by the engine's schema, through `toInvitation`.
 *
 * Persisted drafts are untrusted input, so this schema bounds every string and list. Photos
 * are stored by media key only; their URL and true dimensions come from the server.
 */

const DRAFT_VERSION = 1;

/** Generous caps: the engine schema enforces the real limits with friendly messages. */
const str = (max = 2000) => z.string().max(max).catch('');

const photoSchema = z.strictObject({
  key: z
    .string()
    .max(200)
    .regex(/^inv\/[a-z0-9]+\/[a-z0-9]+\.(?:jpg|png|webp)$/),
  width: z.int().min(1).max(12000),
  height: z.int().min(1).max(12000),
  /** Average colour, painted while the photo loads. */
  color: z
    .string()
    .regex(/^#[0-9a-f]{6}$/)
    .optional(),
  /** Point (in %) kept in frame when the photo is cropped. */
  focus: z
    .strictObject({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
    .optional(),
});
export type DraftPhoto = z.output<typeof photoSchema>;

/** The generated portrait, with the two childhood photos it was made from ("bride|groom"). */
const portraitSchema = photoSchema.extend({ source: z.string().max(420) });
export type DraftPortrait = z.output<typeof portraitSchema>;

const personSchema = z.strictObject({
  fullName: str(200),
  /** No longer edited: both come from the full name (see to-invitation). Kept so older drafts load. */
  displayName: str(120),
  family: str(240),
});

const listItemId = z.string().max(40);

/**
 * Guests reply in the invitation (`form`) or not at all. Earlier drafts could send replies to
 * WhatsApp, a phone, an email or a website: those read as `form` now.
 */
const RSVP_METHODS = ['form', 'none'] as const;

/** How many people one reply may bring by default (the guest included). */
const DEFAULT_MAX_GUESTS = 4;

const isGiftInterest = (value: string): value is GiftInterest =>
  (GIFT_INTERESTS as readonly string[]).includes(value);

const giftWishSchema = z.strictObject({
  interests: z
    .array(z.string().max(40))
    .max(60)
    .catch([])
    .transform((ids) => [...new Set(ids)].filter(isGiftInterest)),
  note: str(400),
});

const noGifts = () => ({
  enabled: false,
  bride: { interests: [], note: '' },
  groom: { interests: [], note: '' },
  home: { interests: [], note: '' },
});

export const draftSchema = z.strictObject({
  v: z.literal(DRAFT_VERSION),
  /** Drafts saved before there was a choice of template are Floral. */
  template: z.enum(TEMPLATE_IDS).catch('floral'),
  mood: z.enum(['light', 'dark']).catch('light'),
  /** What guests read, whatever the editor is in. Drafts saved before there was a choice are English. */
  language: z.enum(LANGUAGES).catch(DEFAULT_LANGUAGE),
  bride: personSchema,
  groom: personSchema,
  event: z.strictObject({
    date: str(10),
    startTime: str(5),
    endTime: str(5),
    timeZone: str(64),
    venueName: str(200),
    address: str(600),
    mapUrl: str(2048),
  }),
  hero: z.strictObject({ photo: photoSchema.optional(), tagline: str(240) }),
  couple: z.strictObject({
    intro: str(1200),
    bridePhoto: photoSchema.optional(),
    brideBio: str(800),
    groomPhoto: photoSchema.optional(),
    groomBio: str(800),
  }),
  story: z.strictObject({
    title: str(120),
    paragraphs: z.array(str(2400)).max(8),
    milestones: z
      .array(
        z.strictObject({
          id: listItemId,
          label: str(80),
          title: str(160),
          text: str(800),
          photo: photoSchema.optional(),
        }),
      )
      .max(12),
  }),
  /**
   * Childhood photos for the AI portrait that opens the story. The photos are private and never
   * published; `portrait` is the generated photo; it and `awaited` are written only by the server.
   */
  childhood: z.strictObject({
    bride: photoSchema.optional(),
    groom: photoSchema.optional(),
    consent: z.boolean().catch(false),
    portrait: portraitSchema.optional(),
    /** The photos (portraitSource) a published invitation still waits for a portrait of. */
    awaited: z.string().max(420).optional(),
  }),
  details: z.strictObject({ dressCode: str(240), notes: str(1200) }),
  schedule: z
    .array(z.strictObject({ id: listItemId, time: str(5), title: str(160), description: str(480) }))
    .max(20),
  location: z.strictObject({ directions: str(1200) }),
  gallery: z.array(photoSchema).max(24),
  // Not strict: fields of the old reply methods (phone, email…) in earlier drafts are dropped.
  rsvp: z.object({
    method: z.enum(RSVP_METHODS).catch('form'),
    maxGuests: z.number().int().min(1).max(RSVP_MAX_GUESTS).catch(DEFAULT_MAX_GUESTS),
    message: str(800),
    deadline: str(10),
  }),
  closing: z.strictObject({ message: str(1200), signature: str(240) }),
  countdown: z.boolean().catch(true),
  /** The small "Made with Everlune" line under the RSVP. */
  credit: z.boolean().catch(true),
  /** The couple allows Everlune to show their invitation in its own marketing. Never assumed. */
  promotion: z.boolean().catch(false),
  /** What the couple would love, for the AI that suggests gifts. Missing from earlier drafts. */
  gifts: z
    .strictObject({
      enabled: z.boolean().catch(false),
      bride: giftWishSchema,
      groom: giftWishSchema,
      home: giftWishSchema,
    })
    .default(noGifts),
});

export type Draft = z.output<typeof draftSchema>;

const emptyPerson = { fullName: '', displayName: '', family: '' };

export const emptyDraft = (
  timeZone = 'Asia/Dubai',
  look: Look = { template: 'floral', mood: 'light' },
  language: Language = DEFAULT_LANGUAGE,
): Draft => ({
  v: DRAFT_VERSION,
  template: look.template,
  mood: look.mood,
  language,
  bride: { ...emptyPerson },
  groom: { ...emptyPerson },
  event: {
    date: '',
    startTime: '',
    endTime: '',
    timeZone,
    venueName: '',
    address: '',
    mapUrl: '',
  },
  hero: { tagline: '' },
  couple: { intro: '', brideBio: '', groomBio: '' },
  story: { title: '', paragraphs: [''], milestones: [] },
  childhood: { consent: false },
  details: { dressCode: '', notes: '' },
  schedule: [],
  location: { directions: '' },
  gallery: [],
  rsvp: { method: 'form', maxGuests: DEFAULT_MAX_GUESTS, message: '', deadline: '' },
  closing: { message: '', signature: '' },
  countdown: true,
  credit: true,
  promotion: false,
  gifts: noGifts(),
});

/** Parses a stored draft, falling back to an empty one if it is unreadable. */
export const readDraft = (value: unknown): Draft => {
  const parsed = draftSchema.safeParse(value);
  return parsed.success ? parsed.data : emptyDraft();
};

/** Identifies the pair of childhood photos a portrait is made from. */
export const portraitSource = (draft: Draft): string =>
  `${draft.childhood.bride?.key ?? ''}|${draft.childhood.groom?.key ?? ''}`;

/** The generated portrait, while it still matches the childhood photos and consent. */
export const currentPortrait = (draft: Draft): DraftPortrait | undefined => {
  const { portrait, consent } = draft.childhood;
  return portrait && consent && portrait.source === portraitSource(draft) ? portrait : undefined;
};

/**
 * Whether the published invitation is still waiting for its portrait. It is of the photos it was
 * published with, whatever the draft holds by now.
 */
export const awaitsPortrait = (draft: Draft): boolean =>
  draft.childhood.consent && draft.childhood.awaited !== undefined;

/** Every media key a draft references, including private childhood photos. */
export const draftMediaKeys = (draft: Draft): { public: string[]; private: string[] } => {
  const pub = [
    draft.hero.photo,
    draft.couple.bridePhoto,
    draft.couple.groomPhoto,
    ...draft.story.milestones.map((m) => m.photo),
    ...draft.gallery,
    draft.childhood.portrait,
  ];
  const priv = [draft.childhood.bride, draft.childhood.groom];
  const keys = (photos: (DraftPhoto | undefined)[]) =>
    photos.filter((p): p is DraftPhoto => p !== undefined).map((p) => p.key);
  return { public: keys(pub), private: keys(priv) };
};

/** The draft without the couple's photos in `keys`: ones whose files are gone. */
export const withoutPhotos = (draft: Draft, keys: readonly string[]): Draft => {
  const next = structuredClone(draft);
  const isGone = (photo: DraftPhoto | undefined) => photo !== undefined && keys.includes(photo.key);
  if (isGone(next.hero.photo)) delete next.hero.photo;
  if (isGone(next.couple.bridePhoto)) delete next.couple.bridePhoto;
  if (isGone(next.couple.groomPhoto)) delete next.couple.groomPhoto;
  for (const milestone of next.story.milestones) {
    if (isGone(milestone.photo)) delete milestone.photo;
  }
  next.gallery = next.gallery.filter((photo) => !isGone(photo));
  if (isGone(next.childhood.bride)) delete next.childhood.bride;
  if (isGone(next.childhood.groom)) delete next.childhood.groom;
  return next;
};

/** Common dialling codes for the venues we serve first, by venue time zone. */
const DIAL_CODES = [
  { code: '+20', country: 'Egypt', zones: ['Africa/Cairo'] },
  { code: '+971', country: 'UAE', zones: ['Asia/Dubai'] },
  { code: '+966', country: 'Saudi Arabia', zones: ['Asia/Riyadh'] },
  { code: '+974', country: 'Qatar', zones: ['Asia/Qatar'] },
  { code: '+965', country: 'Kuwait', zones: ['Asia/Kuwait'] },
  { code: '+973', country: 'Bahrain', zones: ['Asia/Bahrain'] },
  { code: '+968', country: 'Oman', zones: ['Asia/Muscat'] },
  { code: '+962', country: 'Jordan', zones: ['Asia/Amman'] },
  { code: '+961', country: 'Lebanon', zones: ['Asia/Beirut'] },
  { code: '+44', country: 'UK', zones: ['Europe/London'] },
  { code: '+1', country: 'US / Canada', zones: [] as string[] },
] as const;

export function dialCodeFor(timeZone: string): string {
  return (
    DIAL_CODES.find((entry) => (entry.zones as readonly string[]).includes(timeZone))?.code ??
    '+971'
  );
}

/** Venue time zones offered first; any IANA zone is accepted. */
export const COMMON_TIME_ZONES: readonly { readonly id: string; readonly label: Words }[] = [
  { id: 'Africa/Cairo', label: { en: 'Cairo', ar: 'القاهرة' } },
  { id: 'Asia/Dubai', label: { en: 'Dubai, Abu Dhabi', ar: 'دبي، أبوظبي' } },
  { id: 'Asia/Riyadh', label: { en: 'Riyadh, Jeddah', ar: 'الرياض، جدة' } },
  { id: 'Asia/Qatar', label: { en: 'Doha', ar: 'الدوحة' } },
  { id: 'Asia/Kuwait', label: { en: 'Kuwait City', ar: 'الكويت' } },
  { id: 'Asia/Bahrain', label: { en: 'Manama', ar: 'المنامة' } },
  { id: 'Asia/Muscat', label: { en: 'Muscat', ar: 'مسقط' } },
  { id: 'Asia/Amman', label: { en: 'Amman', ar: 'عمّان' } },
  { id: 'Asia/Beirut', label: { en: 'Beirut', ar: 'بيروت' } },
  { id: 'Europe/London', label: { en: 'London', ar: 'لندن' } },
];
