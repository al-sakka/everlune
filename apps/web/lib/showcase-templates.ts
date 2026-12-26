/**
 * The styles customers can see and choose: one fictional couple's invitation, rendered live in
 * each. A style is a template plus, optionally, one of its theme presets (e.g. Floral's dark
 * mode). Shared by server routes and the client-side switcher (no server-only imports).
 */
export const TEMPLATE_IDS = [
  'floral',
  'celestial',
  'deco',
  'andalus',
  'pearl',
  'voyage',
  'dunes',
] as const;

export type TemplateId = (typeof TEMPLATE_IDS)[number];

/** Every template comes in the same two moods. */
export type Mood = 'light' | 'dark';

export type ShowcaseTemplateId = TemplateId | `${TemplateId}-dark`;

export interface TemplateInfo {
  /** Template implementation id from the registry. */
  readonly id: TemplateId;
  readonly name: string;
  /** One line for the homepage and the editor. */
  readonly description: string;
  /** What each mood looks like. */
  readonly light: string;
  readonly dark: string;
}

/** The templates on offer, in the order customers see them. */
export const TEMPLATES: readonly TemplateInfo[] = [
  {
    id: 'floral',
    name: 'Floral',
    description: 'Soft and romantic: script names, hand-drawn blossoms and an arched photo.',
    light: 'Blush paper and dusty-rose blossoms',
    dark: 'The same garden by moonlight',
  },
  {
    id: 'celestial',
    name: 'Celestial',
    description:
      'Written in the stars: an astrolabe, constellations and a moon that turns to full.',
    light: 'Lavender dawn and antique gold',
    dark: 'Midnight indigo and starlight',
  },
  {
    id: 'deco',
    name: 'Deco',
    description:
      'Nineteen-twenties glamour: gilt sunbursts, stepped frames and lift doors that part.',
    light: 'Ivory lacquer and gilt',
    dark: 'Black lacquer, lit from below',
  },
  {
    id: 'andalus',
    name: 'Andalus',
    description:
      'A palace courtyard: star tiles, pointed arches and lantern light behind carved doors.',
    light: 'Emerald tile and terracotta',
    dark: 'The courtyard after sunset',
  },
  {
    id: 'pearl',
    name: 'Pearl',
    description:
      'Beneath the Gulf: strands of pearls, coral and slow tides, inside a scallop shell.',
    light: 'Sunlit water and coral',
    dark: 'Deep sea and moonlit pearls',
  },
  {
    id: 'voyage',
    name: 'Voyage',
    description:
      'A love letter by airmail: photo stamps, paper planes and a boarding pass to tear.',
    light: 'Airmail paper, red and navy',
    dark: 'The night flight, in runway amber',
  },
  {
    id: 'dunes',
    name: 'Dunes',
    description:
      'Golden hour in the desert: rolling dunes, a caravan and tent drapes that open on sunrise.',
    light: 'Apricot sky and burnt orange',
    dark: 'Violet dusk and embers',
  },
];

export const templateInfo = (id: TemplateId): TemplateInfo => {
  const found = TEMPLATES.find((template) => template.id === id);
  if (!found) throw new Error(`Unknown template "${id}"`);
  return found;
};

export interface ShowcaseStyle {
  /** URL segment: `/showcase/<id>`. */
  readonly id: ShowcaseTemplateId;
  readonly template: TemplateId;
  /** Theme preset from the template's manifest; the template's defaults when absent. */
  readonly preset?: 'dark';
  /** Short label for the switcher ("Light" / "Dark"). */
  readonly label: string;
  /** Full name ("Floral · Dark"). */
  readonly name: string;
  /** Switcher icon; on phones the switcher shows icons only, leaving the top centre free. */
  readonly icon: 'sun' | 'moon';
}

/** A template's light and dark styles, in that order. */
export const moodsOf = (id: TemplateId): readonly [ShowcaseStyle, ShowcaseStyle] => {
  const { name } = templateInfo(id);
  return [
    { id, template: id, label: 'Light', name: `${name} · Light`, icon: 'sun' },
    {
      id: `${id}-dark`,
      template: id,
      preset: 'dark',
      label: 'Dark',
      name: `${name} · Dark`,
      icon: 'moon',
    },
  ];
};

export const SHOWCASE_TEMPLATES: readonly ShowcaseStyle[] = TEMPLATE_IDS.flatMap(moodsOf);

/** The style the homepage leads with. Every style's full demo lives at `/showcase/<id>`. */
export const DEFAULT_SHOWCASE_TEMPLATE: ShowcaseTemplateId = 'floral';

export const isShowcaseTemplate = (id: string): id is ShowcaseTemplateId =>
  SHOWCASE_TEMPLATES.some((style) => style.id === id);

export const showcaseStyle = (id: ShowcaseTemplateId): ShowcaseStyle => {
  const found = SHOWCASE_TEMPLATES.find((style) => style.id === id);
  if (!found) throw new Error(`Unknown showcase style "${id}"`);
  return found;
};

/** The template and mood a customer picks, as carried from an example into their invitation. */
export interface Look {
  readonly template: TemplateId;
  readonly mood: Mood;
}

/** Reads a look from untrusted input (a query string, a cookie); undefined when unknown. */
export const parseLook = (template: unknown, mode?: unknown): Look | undefined => {
  const id = TEMPLATE_IDS.find((known) => known === template);
  return id && { template: id, mood: mode === 'dark' ? 'dark' : 'light' };
};

/** Opening frame of a style, captured from the real rendering (scripts/capture-showcase-previews.mjs). */
export const previewOf = (template: TemplateId, mood: Mood): string =>
  `/showcase-photos/previews/${mood === 'dark' ? `${template}-dark` : template}.webp`;

/** A design's sealed opening, the homepage phone's first frame (same script as `previewOf`). */
export const openingOf = (template: TemplateId): string =>
  `/showcase-photos/previews/${template}-envelope.webp`;

/**
 * Recorded tours, by version: site files are cached for a year, so a re-recorded video needs a
 * new name (scripts/record-showcase-tour.mjs).
 */
const TOUR_VERSION: Readonly<Record<TemplateId, number>> = {
  floral: 3,
  celestial: 1,
  deco: 1,
  andalus: 1,
  pearl: 1,
  voyage: 1,
  dunes: 1,
};

/**
 * Every tour rests on the sealed opening before it is tapped (ENVELOPE_HOLD_MS in the recorder).
 * The poster already shows that, so the first play starts here, as the opening begins to move.
 * The loop returns to the very start, where the rest gives the story a breath between plays.
 */
const TOUR_START_S = 1.7;

/** The video of a design's whole invitation, from the moment it opens to RSVP. */
export const tourOf = (template: TemplateId): string =>
  `/showcase-photos/previews/${template}-tour-v${String(TOUR_VERSION[template])}.mp4#t=${String(TOUR_START_S)}`;

/**
 * Remembers the example a visitor chose on /create until they have paid (`<template>.<mood>`),
 * so their invitation starts in it. Not sensitive: it is validated and only sets a look.
 */
export const LOOK_COOKIE = 'everlune-look';

export const showcaseHref = (id: ShowcaseTemplateId): string => `/showcase/${id}`;

export const createHref = (id?: ShowcaseTemplateId): string => {
  if (!id) return '/create';
  const style = showcaseStyle(id);
  return style.preset
    ? `/create?template=${style.template}&mode=${style.preset}`
    : `/create?template=${style.template}`;
};
