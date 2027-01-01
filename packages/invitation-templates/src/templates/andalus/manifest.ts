import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Andalus — a palace courtyard: carved plaster lattice, eight-pointed khatam stars, pointed arches
 * edged in glazed tile and brass lanterns swinging on their chains. The opening is the palace
 * gate: two studded doors swing inward and the courtyard's light pours out.
 *
 * Colour roles: `primary` (glazed tile) paints the lattice, tile, the names (large type only) and
 * the RSVP button; `accent` (brass, terracotta) paints lanterns, frames and years.
 */
export const andalusManifest: TemplateManifestInput = {
  id: 'andalus',
  version: '1.0.0',
  name: { en: 'Andalus', ar: 'أندلس' },
  description: {
    en: 'A palace courtyard at dusk. Zellige stars, pointed arches and brass lanterns behind carved double doors.',
    ar: 'يُفتح باب القصر المنقوش على فناء أندلسي عند الغروب، تزيّنه نجوم البلاط والأقواس والفوانيس النحاسية.',
  },
  previewImage: {
    src: '/templates/andalus/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Andalus template: a photo in a pointed arch of tile and brass, hung with lanterns',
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
        background: '#fbf6ec',
        surface: '#f1e6d1',
        text: '#1d3230',
        textMuted: '#4f6059',
        primary: '#0f5f5c',
        onPrimary: '#ffffff',
        accent: '#a9532c',
        border: '#dfcfae',
      },
      typography: {
        heading: { latin: 'marcellus', arabic: 'amiri' },
        body: { latin: 'lora', arabic: 'amiri' },
        accent: { latin: 'marcellus', arabic: 'aref-ruqaa' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 10, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // The same courtyard by lantern light: deep green tile, with the brass aglow.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#0a1d1f',
            surface: '#142d2f',
            text: '#f5ecd9',
            textMuted: '#bfc4b0',
            primary: '#62c3b3',
            onPrimary: '#08211f',
            accent: '#e2ab60',
            border: '#2a4a49',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'welcome you to the celebration of their wedding',
      'template.closing.farewell': 'Our door is open to you',
    },
    ar: {
      'template.hero.invite': 'يتشرفان بدعوتكم لحضور حفل زفافهما',
      'template.closing.farewell': 'بابنا مفتوح لكم وقلوبنا قبله',
    },
  },
};
