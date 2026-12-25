import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Celestial — a wedding charted in the night sky: an astrolabe that turns as you scroll, crossed
 * orbits, constellations down the margins and photographs seen as full moons. The opening is an
 * eclipse: the rings align, the shadow slides off the moon and its light fills the screen.
 *
 * Colour roles: `accent` (gold) paints every instrument, star and the names (large type only);
 * `primary` fills the RSVP button; body text always uses `text`/`textMuted`.
 */
export const celestialManifest: TemplateManifestInput = {
  id: 'celestial',
  version: '1.0.0',
  name: { en: 'Celestial', ar: 'سماوي' },
  description: {
    en: 'A love written in the stars. Astrolabe rings, constellations and moonlit portraits, opened by an eclipse.',
    ar: 'حب مكتوب بين النجوم. حلقات أسطرلاب وأبراج سماوية وصور كالقمر، يفتتحها مشهد الكسوف.',
  },
  previewImage: {
    src: '/templates/celestial/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Celestial template: a round, moon-like photo ringed in gold beside italic names among stars',
  },
  supportedLocales: ['en', 'ar'],
  sections: {
    order: [
      'hero',
      'couple',
      'story',
      'countdown',
      'details',
      'schedule',
      'location',
      'gallery',
      'rsvp',
      'closing',
    ],
    required: ['hero'],
    // Fixed: every Everlune template tells the invitation in the same order.
    allowReorder: false,
  },
  theme: {
    defaults: {
      colors: {
        background: '#f5f3fb',
        surface: '#e9e5f6',
        text: '#28244a',
        textMuted: '#575179',
        primary: '#3f3a7a',
        onPrimary: '#ffffff',
        accent: '#8f6c2b',
        border: '#d3cdea',
      },
      typography: {
        heading: { latin: 'cormorant-garamond', arabic: 'amiri' },
        body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'cormorant-garamond', arabic: 'amiri' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 24, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // The same sky after midnight: deep indigo, with the instruments in lamplit gold.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#110f26',
            surface: '#1e1b3c',
            text: '#f1eeff',
            textMuted: '#bdb7de',
            primary: '#e3c27a',
            onPrimary: '#17142e',
            accent: '#e3c27a',
            border: '#39345f',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'invite you to celebrate their wedding beneath the stars',
      'template.closing.farewell': 'Until the stars align',
    },
    ar: {
      'template.hero.invite': 'يتشرفان بدعوتكم لمشاركتهما فرحة زفافهما تحت النجوم',
      'template.closing.farewell': 'نلقاكم حين تتلألأ النجوم',
    },
  },
};
