import { type Both, inBoth, type Language, type Words } from './language';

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
  readonly name: Words;
  /** One line for the homepage and the editor. */
  readonly description: Words;
  /** What each mood looks like. */
  readonly light: Words;
  readonly dark: Words;
}

/** The templates on offer, in the order customers see them. */
export const TEMPLATES: readonly TemplateInfo[] = [
  {
    id: 'floral',
    name: { en: 'Floral', ar: 'زهور' },
    description: {
      en: 'Hand-drawn flowers frame your names in script, with an arch around your favourite photo.',
      ar: 'أزهار مرسومة يدويًا تحيط باسميكما المكتوبين بخط رقيق، وصورتكما المفضّلة داخل إطار مقوّس.',
    },
    light: { en: 'Blush paper and dusty-rose blossoms', ar: 'ورق وردي وأزهار بلون الورد الهادئ' },
    dark: { en: 'The same garden by moonlight', ar: 'الحديقة نفسها في ضوء القمر' },
  },
  {
    id: 'celestial',
    name: { en: 'Celestial', ar: 'نجوم' },
    description: {
      en: 'An astrolabe opens onto a sky of constellations as the moon slowly fills.',
      ar: 'ينفتح الأسطرلاب على سماء مرصّعة بالنجوم، ويكتمل القمر أمامكما.',
    },
    light: { en: 'Lavender dawn and antique gold', ar: 'فجر بنفسجي وذهب عتيق' },
    dark: { en: 'Midnight indigo and starlight', ar: 'نيلي منتصف الليل وضوء النجوم' },
  },
  {
    id: 'deco',
    name: { en: 'Deco', ar: 'ديكو' },
    description: {
      en: 'A pair of lift doors opens onto stepped frames and gold sunbursts, straight out of the 1920s.',
      ar: 'تفتح أبواب المصعد على إطارات متدرّجة وأشعة ذهبية تستحضر أناقة العشرينيات.',
    },
    light: { en: 'Ivory lacquer and gilt', ar: 'عاج لامع وتذهيب' },
    dark: { en: 'Black lacquer, lit from below', ar: 'أسود لامع بإضاءة من الأسفل' },
  },
  {
    id: 'andalus',
    name: { en: 'Andalus', ar: 'أندلس' },
    description: {
      en: 'Open the carved doors to a lantern-lit courtyard of star tiles and pointed arches.',
      ar: 'خلف الأبواب المنقوشة فناء قصر أندلسي، تزيّن أرضه نجوم من البلاط وتضيء الفوانيس أقواسه.',
    },
    light: { en: 'Emerald tile and terracotta', ar: 'بلاط زمردي ودرجات فخّارية' },
    dark: { en: 'The courtyard after sunset', ar: 'فناء القصر بعد الغروب' },
  },
  {
    id: 'pearl',
    name: { en: 'Pearl', ar: 'لؤلؤ' },
    description: {
      en: 'A scallop shell opens on a quiet world of coral, pearls and the slow tides of the Gulf.',
      ar: 'تنفتح صدفة على لآلئ الخليج ومرجانه، وتنساب الأمواج برفق.',
    },
    light: { en: 'Sunlit water and coral', ar: 'ضوء الشمس على الماء والمرجان' },
    dark: { en: 'Deep sea and moonlit pearls', ar: 'بحر عميق ولآلئ تحت القمر' },
  },
  {
    id: 'voyage',
    name: { en: 'Voyage', ar: 'رحلة' },
    description: {
      en: 'Tear a boarding pass to open a love letter filled with paper planes and stamps made from your photos.',
      ar: 'تفتح تذكرة السفر رسالة حب تزيّنها طائرات ورقية وطوابع تحمل صوركما.',
    },
    light: { en: 'Airmail paper, red and navy', ar: 'ورق البريد الجوي بالأحمر والكحلي' },
    dark: { en: 'The night flight, in runway amber', ar: 'رحلة ليلية بأضواء المدرج' },
  },
  {
    id: 'dunes',
    name: { en: 'Dunes', ar: 'كثبان' },
    description: {
      en: 'Part the tent curtains at sunrise to find golden dunes and a caravan crossing the ridge.',
      ar: 'تنفرج ستائر الخيمة عند الشروق عن رمال ذهبية وقافلة تعبر الكثبان.',
    },
    light: { en: 'Apricot sky and burnt orange', ar: 'سماء مشمشية وبرتقالي داكن' },
    dark: { en: 'Violet dusk and embers', ar: 'سماء بنفسجية عند الغروب ووهج الجمر' },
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
  readonly label: Words;
  /** Full name ("Floral · Dark"). */
  readonly name: Words;
  /** Switcher icon; on phones the switcher shows icons only, leaving the top centre free. */
  readonly icon: 'sun' | 'moon';
}

export const MOOD_LABELS: Readonly<Record<Mood, Words>> = {
  light: { en: 'Light', ar: 'فاتح' },
  dark: { en: 'Dark', ar: 'داكن' },
};

/** A template's light and dark styles, in that order. */
export const moodsOf = (id: TemplateId): readonly [ShowcaseStyle, ShowcaseStyle] => {
  const { name } = templateInfo(id);
  const full = (mood: Mood) =>
    inBoth((language) => `${name[language]} · ${MOOD_LABELS[mood][language]}`);
  return [
    { id, template: id, label: MOOD_LABELS.light, name: full('light'), icon: 'sun' },
    {
      id: `${id}-dark`,
      template: id,
      preset: 'dark',
      label: MOOD_LABELS.dark,
      name: full('dark'),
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

/** The Arabic pictures ship with the site; the English ones are site photos (scripts/site-photos.mjs). */
const PREVIEWS: Both<string> = { en: '/showcase-photos/previews', ar: '/previews/ar' };
const PICTURE = /\/showcase-photos\/previews|\/previews\/ar/;

/** Where the same picture is in the other language; undefined for any other image. */
export const pictureIn = (src: string, language: Language): string | undefined =>
  PICTURE.test(src) ? src.replace(PICTURE, PREVIEWS[language]) : undefined;

/** Opening frame of a style, captured from the real rendering (scripts/capture-showcase-previews.mjs). */
export const previewOf = (template: TemplateId, mood: Mood, language: Language): string =>
  `${PREVIEWS[language]}/${mood === 'dark' ? `${template}-dark` : template}.webp`;

/** A design's sealed opening, the homepage phone's first frame (same script as `previewOf`). */
export const openingOf = (template: TemplateId, language: Language): string =>
  `${PREVIEWS[language]}/${template}-envelope.webp`;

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

/** The Arabic tours were all recorded together. */
const TOUR_VERSION_AR = 1;

/**
 * Every tour rests on the sealed opening before it is tapped (ENVELOPE_HOLD_MS in the recorder).
 * The poster already shows that, so the first play starts here, as the opening begins to move.
 * The loop returns to the very start, where the rest gives the story a breath between plays.
 */
const TOUR_START_S = 1.7;

/** The video of a design's whole invitation, from the moment it opens to RSVP. */
export const tourOf = (template: TemplateId, language: Language): string =>
  `/showcase-photos/previews/${template}-tour-${
    language === 'ar' ? `ar-v${String(TOUR_VERSION_AR)}` : `v${String(TOUR_VERSION[template])}`
  }.mp4#t=${String(TOUR_START_S)}`;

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
