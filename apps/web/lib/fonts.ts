import type { FontId } from '@everlune/invitation-core';
import {
  Amiri,
  Aref_Ruqaa,
  Cormorant_Garamond,
  Courier_Prime,
  DM_Serif_Display,
  Great_Vibes,
  IBM_Plex_Sans_Arabic,
  Italiana,
  Jost,
  Lora,
  Marcellus,
  Parisienne,
  Playfair_Display,
  Poiret_One,
  Reem_Kufi,
} from 'next/font/google';
import localFont from 'next/font/local';

/**
 * Self-hosted fonts (downloaded at build time by next/font; no runtime requests to Google).
 * Each defines the CSS variable the engine's font catalog expects.
 *
 * `preload: false`: every catalog font must be *available* (customers choose fonts), but an
 * invitation only uses 2–4 of them. Preloading all would waste bandwidth; @font-face rules are
 * cheap and browsers download only the faces a page actually uses. Subsets carry
 * `unicode-range`, so Arabic files load only when Arabic text is present.
 * `display: swap` + automatic metric-adjusted fallbacks keep text visible without layout shift.
 */
const cormorantGaramond = Cormorant_Garamond({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600'],
  style: ['normal', 'italic'],
  variable: '--el-font-src-cormorant-garamond',
  display: 'swap',
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--el-font-src-playfair-display',
  display: 'swap',
  preload: false,
});
const lora = Lora({
  subsets: ['latin'],
  style: ['normal', 'italic'],
  variable: '--el-font-src-lora',
  display: 'swap',
  preload: false,
});
const jost = Jost({
  subsets: ['latin'],
  variable: '--el-font-src-jost',
  display: 'swap',
  preload: false,
});
const greatVibes = Great_Vibes({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-great-vibes',
  display: 'swap',
  preload: false,
});
const poiretOne = Poiret_One({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-poiret-one',
  display: 'swap',
  preload: false,
});
const marcellus = Marcellus({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-marcellus',
  display: 'swap',
  preload: false,
});
const parisienne = Parisienne({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-parisienne',
  display: 'swap',
  preload: false,
});
const dmSerifDisplay = DM_Serif_Display({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-dm-serif-display',
  display: 'swap',
  preload: false,
});
const courierPrime = Courier_Prime({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-courier-prime',
  display: 'swap',
  preload: false,
});
const italiana = Italiana({
  subsets: ['latin'],
  weight: '400',
  variable: '--el-font-src-italiana',
  display: 'swap',
  preload: false,
});
const amiri = Amiri({
  subsets: ['arabic', 'latin'],
  weight: ['400', '700'],
  variable: '--el-font-src-amiri',
  display: 'swap',
  preload: false,
});
const ibmPlexSansArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic'],
  weight: ['300', '400', '500', '600'],
  variable: '--el-font-src-ibm-plex-sans-arabic',
  display: 'swap',
  preload: false,
});
const arefRuqaa = Aref_Ruqaa({
  subsets: ['arabic'],
  weight: ['400', '700'],
  variable: '--el-font-src-aref-ruqaa',
  display: 'swap',
  preload: false,
});
const reemKufi = Reem_Kufi({
  subsets: ['arabic'],
  weight: '400',
  variable: '--el-font-src-reem-kufi',
  display: 'swap',
  preload: false,
});

/**
 * Jost figures only (digits, separators, AM/PM): templates set years, countdowns and times in it.
 * A 5 KB subset of the Jost Latin file (SIL OFL 1.1, see fonts/OFL-jost.md) instead of the
 * 26 KB full face. No metric fallback: missing glyphs (e.g. Arabic-Indic digits) must fall
 * through to the template's own font stack, not to Arial.
 */
const jostFigures = localFont({
  src: './fonts/jost-figures.woff2',
  weight: '100 900',
  variable: '--el-font-figures',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
});

/**
 * The same figures for the site's own pages (homepage, examples' chrome): limited to the ten
 * digits by `unicode-range`, so putting it first in a font stack changes the numerals only —
 * every letter and punctuation mark keeps the stack's own face.
 */
const jostDigits = localFont({
  src: './fonts/jost-figures.woff2',
  weight: '100 900',
  variable: '--site-font-digits',
  display: 'swap',
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: 'unicode-range', value: 'U+0030-0039' }],
});

/** Typed against the engine catalog: adding a catalog font without loading it fails to compile. */
const FONTS: Record<FontId, { readonly variable: string }> = {
  'cormorant-garamond': cormorantGaramond,
  'playfair-display': playfairDisplay,
  lora,
  jost,
  'great-vibes': greatVibes,
  'poiret-one': poiretOne,
  marcellus,
  parisienne,
  'dm-serif-display': dmSerifDisplay,
  'courier-prime': courierPrime,
  italiana,
  amiri,
  'ibm-plex-sans-arabic': ibmPlexSansArabic,
  'aref-ruqaa': arefRuqaa,
  'reem-kufi': reemKufi,
};

/** Class names defining every `--el-font-src-*` variable; apply to <html>. */
export const fontVariables = [...Object.values(FONTS), jostFigures, jostDigits]
  .map((font) => font.variable)
  .join(' ');
