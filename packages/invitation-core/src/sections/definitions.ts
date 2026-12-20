/**
 * The closed set of section types the engine understands. Templates choose which
 * of these they implement and in which order they appear.
 */
export const SECTION_TYPES = [
  'hero',
  'couple',
  'story',
  'countdown',
  'details',
  'location',
  'gallery',
  'schedule',
  'rsvp',
  'closing',
] as const;

export type SectionType = (typeof SECTION_TYPES)[number];

/**
 * Sections whose content can be fully derived from the invitation's core facts
 * (couple, event, venue). Only these may be declared `required` by a template,
 * because the engine can always render them even when the invitation omits them.
 */
export const DERIVABLE_SECTION_TYPES = [
  'hero',
  'countdown',
  'details',
  'location',
] as const satisfies readonly SectionType[];

export const isDerivableSection = (type: SectionType): boolean =>
  (DERIVABLE_SECTION_TYPES as readonly SectionType[]).includes(type);
