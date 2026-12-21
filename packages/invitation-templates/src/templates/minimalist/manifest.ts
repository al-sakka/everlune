import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Minimalist — quiet luxury through restraint: generous whitespace, a single centred column,
 * light serif display type and hairline rules. Pure data; safe to import eagerly.
 */
export const minimalistManifest: TemplateManifestInput = {
  id: 'minimalist',
  version: '2.0.0',
  name: { en: 'Minimalist', ar: 'بسيط' },
  description: {
    en: 'Clean, airy and typographic. Large names, hairline details and nothing that competes with them.',
    ar: 'تصميم نقي وواسع يعتمد على الخط. أسماء كبيرة وتفاصيل رقيقة دون أي تشتيت.',
  },
  previewImage: {
    src: '/templates/minimalist/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Minimalist template: large serif names on a white page',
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
    allowReorder: false,
  },
  theme: {
    defaults: {
      colors: {
        background: '#ffffff',
        surface: '#f6f5f2',
        text: '#1c1c1c',
        textMuted: '#686868',
        primary: '#1c1c1c',
        onPrimary: '#ffffff',
        accent: '#7a6b4f',
        border: '#e2dfd8',
      },
      typography: {
        heading: { latin: 'cormorant-garamond', arabic: 'amiri' },
        body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'cormorant-garamond', arabic: 'amiri' },
        headingWeight: 300,
        scale: 1.333,
      },
      shape: { radius: 0, borderWidth: 1 },
      spacing: { density: 'spacious' },
      decoration: { ornament: 'subtle' },
    },
    presets: {
      stone: {
        name: { en: 'Stone', ar: 'حجري' },
        tokens: {
          colors: {
            background: '#f4f1ec',
            surface: '#ebe6de',
            text: '#2a2723',
            textMuted: '#615a51',
            primary: '#2a2723',
            border: '#d6cfc4',
            accent: '#6e604a',
          },
        },
      },
      midnight: {
        name: { en: 'Midnight', ar: 'منتصف الليل' },
        tokens: {
          colors: {
            background: '#111214',
            surface: '#1b1c1f',
            text: '#f1efea',
            textMuted: '#a9a6a0',
            primary: '#f1efea',
            onPrimary: '#111214',
            accent: '#c2b49a',
            border: '#33343a',
          },
        },
      },
    },
    customizable: ['colors', 'typography', 'spacing', 'decoration', 'sections'],
  },
  messages: {
    en: { 'template.hero.kicker': 'We are getting married' },
    ar: { 'template.hero.kicker': 'نحتفل بزفافنا' },
  },
};
