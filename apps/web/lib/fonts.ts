import type { FontId } from '@everlune/invitation-core';
import {
  Amiri,
  Aref_Ruqaa,
  Cormorant_Garamond,
  Great_Vibes,
  IBM_Plex_Sans_Arabic,
  Jost,
  Lora,
  Playfair_Display,
} from 'next/font/google';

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

/** Typed against the engine catalog: adding a catalog font without loading it fails to compile. */
const FONTS: Record<FontId, { readonly variable: string }> = {
  'cormorant-garamond': cormorantGaramond,
  'playfair-display': playfairDisplay,
  lora,
  jost,
  'great-vibes': greatVibes,
  amiri,
  'ibm-plex-sans-arabic': ibmPlexSansArabic,
  'aref-ruqaa': arefRuqaa,
};

/** Class names defining every `--el-font-src-*` variable; apply to <html>. */
export const fontVariables = Object.values(FONTS)
  .map((font) => font.variable)
  .join(' ');
