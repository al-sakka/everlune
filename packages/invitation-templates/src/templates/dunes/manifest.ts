import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Dunes — golden hour in the Empty Quarter: a low sun, ridges of sand rolling by at two speeds, a
 * caravan on the horizon, date palms and bands of Sadu weaving. The opening is a Bedouin tent
 * whose drapes are drawn aside on the sunrise.
 *
 * Colour roles: `accent` (burnt orange) paints the sun, sand, weaving and the names (large type
 * only); `primary` (henna) fills the RSVP button; caravan and palms are `text` warmed by `accent`.
 */
export const dunesManifest: TemplateManifestInput = {
  id: 'dunes',
  version: '1.0.0',
  name: { en: 'Dunes', ar: 'كثبان' },
  description: {
    en: 'Golden hour in the desert. Dunes that roll past, a caravan on the ridge and tent drapes that part on the sunrise.',
    ar: 'ساعة الغروب في الصحراء. كثبان متموجة وقافلة على الأفق وستائر خيمة تنفتح على شروق الشمس.',
  },
  previewImage: {
    src: '/templates/dunes/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Dunes template: tall names over a leaf-shaped photo, with a camel caravan crossing the sand',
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
        background: '#fdf3e7',
        surface: '#f9e2ca',
        text: '#42241c',
        textMuted: '#6f4a39',
        primary: '#8f3f24',
        onPrimary: '#ffffff',
        accent: '#bb5527',
        border: '#ecc9a6',
      },
      typography: {
        heading: { latin: 'italiana', arabic: 'aref-ruqaa' },
        body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'italiana', arabic: 'aref-ruqaa' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 8, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // After sunset: a violet sky, embers on the horizon and the same caravan heading home.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#201019',
            surface: '#341b28',
            text: '#fbe9dc',
            textMuted: '#d9b7aa',
            primary: '#f0a35e',
            onPrimary: '#2a1310',
            accent: '#f08a5d',
            border: '#553041',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'invite you to celebrate their wedding under the desert sky',
      'template.closing.farewell': 'Until the sun meets the sand',
    },
    ar: {
      'template.hero.invite': 'يدعوانكم للاحتفال بزفافهما تحت سماء الصحراء',
      'template.closing.farewell': 'نلتقي حين تعانق الشمس الرمال',
    },
  },
};
