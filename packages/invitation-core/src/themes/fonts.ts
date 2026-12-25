/**
 * Font catalog. Customers pick fonts by id, never by raw `font-family` strings, which
 * keeps styling injection-proof and guarantees every font is self-hosted by the host
 * application (no third-party font requests at runtime).
 *
 * The host must define each `cssVariable` (e.g. via next/font). Templates never
 * reference these variables directly; they use the theme's composed stacks
 * (`--el-font-heading`, `--el-font-body`, `--el-font-accent`).
 */
export type FontScript = 'latin' | 'arabic';
export type FontCategory = 'serif' | 'sans' | 'script' | 'display';

export interface FontDefinition {
  readonly id: string;
  readonly label: string;
  readonly script: FontScript;
  readonly category: FontCategory;
  readonly cssVariable: `--el-font-src-${string}`;
  /** System fallback stack appended after the web fonts. */
  readonly fallback: string;
}

const SERIF_FALLBACK = 'Georgia, "Times New Roman", serif';
const SANS_FALLBACK = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';
const ARABIC_SERIF_FALLBACK = '"Geeza Pro", "Traditional Arabic", serif';
const ARABIC_SANS_FALLBACK = '"Geeza Pro", Tahoma, sans-serif';

export const FONT_CATALOG = {
  'cormorant-garamond': {
    id: 'cormorant-garamond',
    label: 'Cormorant Garamond',
    script: 'latin',
    category: 'serif',
    cssVariable: '--el-font-src-cormorant-garamond',
    fallback: SERIF_FALLBACK,
  },
  'playfair-display': {
    id: 'playfair-display',
    label: 'Playfair Display',
    script: 'latin',
    category: 'display',
    cssVariable: '--el-font-src-playfair-display',
    fallback: SERIF_FALLBACK,
  },
  lora: {
    id: 'lora',
    label: 'Lora',
    script: 'latin',
    category: 'serif',
    cssVariable: '--el-font-src-lora',
    fallback: SERIF_FALLBACK,
  },
  jost: {
    id: 'jost',
    label: 'Jost',
    script: 'latin',
    category: 'sans',
    cssVariable: '--el-font-src-jost',
    fallback: SANS_FALLBACK,
  },
  'great-vibes': {
    id: 'great-vibes',
    label: 'Great Vibes',
    script: 'latin',
    category: 'script',
    cssVariable: '--el-font-src-great-vibes',
    fallback: `cursive, ${SERIF_FALLBACK}`,
  },
  'poiret-one': {
    id: 'poiret-one',
    label: 'Poiret One',
    script: 'latin',
    category: 'display',
    cssVariable: '--el-font-src-poiret-one',
    fallback: SANS_FALLBACK,
  },
  marcellus: {
    id: 'marcellus',
    label: 'Marcellus',
    script: 'latin',
    category: 'serif',
    cssVariable: '--el-font-src-marcellus',
    fallback: SERIF_FALLBACK,
  },
  parisienne: {
    id: 'parisienne',
    label: 'Parisienne',
    script: 'latin',
    category: 'script',
    cssVariable: '--el-font-src-parisienne',
    fallback: `cursive, ${SERIF_FALLBACK}`,
  },
  'dm-serif-display': {
    id: 'dm-serif-display',
    label: 'DM Serif Display',
    script: 'latin',
    category: 'display',
    cssVariable: '--el-font-src-dm-serif-display',
    fallback: SERIF_FALLBACK,
  },
  'courier-prime': {
    id: 'courier-prime',
    label: 'Courier Prime',
    script: 'latin',
    category: 'serif',
    cssVariable: '--el-font-src-courier-prime',
    fallback: '"Courier New", Courier, monospace',
  },
  italiana: {
    id: 'italiana',
    label: 'Italiana',
    script: 'latin',
    category: 'display',
    cssVariable: '--el-font-src-italiana',
    fallback: SERIF_FALLBACK,
  },
  amiri: {
    id: 'amiri',
    label: 'Amiri',
    script: 'arabic',
    category: 'serif',
    cssVariable: '--el-font-src-amiri',
    fallback: ARABIC_SERIF_FALLBACK,
  },
  'ibm-plex-sans-arabic': {
    id: 'ibm-plex-sans-arabic',
    label: 'IBM Plex Sans Arabic',
    script: 'arabic',
    category: 'sans',
    cssVariable: '--el-font-src-ibm-plex-sans-arabic',
    fallback: ARABIC_SANS_FALLBACK,
  },
  'aref-ruqaa': {
    id: 'aref-ruqaa',
    label: 'Aref Ruqaa',
    script: 'arabic',
    category: 'display',
    cssVariable: '--el-font-src-aref-ruqaa',
    fallback: ARABIC_SERIF_FALLBACK,
  },
  'reem-kufi': {
    id: 'reem-kufi',
    label: 'Reem Kufi',
    script: 'arabic',
    category: 'display',
    cssVariable: '--el-font-src-reem-kufi',
    fallback: ARABIC_SANS_FALLBACK,
  },
} as const satisfies Record<string, FontDefinition>;

export type FontId = keyof typeof FONT_CATALOG;
export const FONT_IDS = Object.keys(FONT_CATALOG) as [FontId, ...FontId[]];

type FontIdForScript<S extends FontScript> = {
  [K in FontId]: (typeof FONT_CATALOG)[K]['script'] extends S ? K : never;
}[FontId];
export type LatinFontId = FontIdForScript<'latin'>;
export type ArabicFontId = FontIdForScript<'arabic'>;

export const LATIN_FONT_IDS = FONT_IDS.filter(
  (id): id is LatinFontId => FONT_CATALOG[id].script === 'latin',
) as [LatinFontId, ...LatinFontId[]];
export const ARABIC_FONT_IDS = FONT_IDS.filter(
  (id): id is ArabicFontId => FONT_CATALOG[id].script === 'arabic',
) as [ArabicFontId, ...ArabicFontId[]];
