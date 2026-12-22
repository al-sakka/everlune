import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Luxury — an engraved, ceremonial card: deep espresso ground, fine double gold frame,
 * corner ornaments, display serif names and a split, gold-ruled date. Pure data.
 */
export const luxuryManifest: TemplateManifestInput = {
  id: 'luxury',
  version: '2.0.0',
  name: { en: 'Luxury', ar: 'فخامة' },
  description: {
    en: 'A ceremonial evening card: deep tones, gold hairline frames, ornaments and grand display typography.',
    ar: 'بطاقة احتفالية مسائية بألوان عميقة وإطارات ذهبية رفيعة وزخارف وخطوط عرض فاخرة.',
  },
  previewImage: {
    src: '/templates/luxury/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Luxury template: gold-framed names on a dark espresso card',
  },
  supportedLocales: ['en', 'ar'],
  sections: {
    order: [
      'hero',
      'countdown',
      'couple',
      'story',
      'details',
      'schedule',
      'location',
      'gallery',
      'rsvp',
      'closing',
    ],
    required: ['hero', 'details'],
    allowReorder: false,
  },
  theme: {
    defaults: {
      colors: {
        background: '#14110e',
        surface: '#1d1915',
        text: '#f3ead8',
        textMuted: '#bfb29a',
        primary: '#c9a45c',
        onPrimary: '#14110e',
        accent: '#c9a45c',
        border: '#4a3f2e',
      },
      typography: {
        heading: { latin: 'playfair-display', arabic: 'aref-ruqaa' },
        body: { latin: 'cormorant-garamond', arabic: 'amiri' },
        accent: { latin: 'great-vibes', arabic: 'aref-ruqaa' },
        headingWeight: 400,
        baseSize: 18,
        scale: 1.3,
      },
      shape: { radius: 0, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      emerald: {
        name: { en: 'Emerald', ar: 'زمرّد' },
        tokens: {
          colors: {
            background: '#0d1a16',
            surface: '#13241f',
            text: '#f1ebdc',
            textMuted: '#b5b9a6',
            primary: '#cfae67',
            onPrimary: '#0d1a16',
            accent: '#cfae67',
            border: '#33473c',
          },
        },
      },
      burgundy: {
        name: { en: 'Burgundy', ar: 'عنّابي' },
        tokens: {
          colors: {
            background: '#1e0d12',
            surface: '#2a131a',
            text: '#f6e9e2',
            textMuted: '#c9b0a8',
            primary: '#d4af6a',
            onPrimary: '#1e0d12',
            accent: '#d4af6a',
            border: '#523039',
          },
        },
      },
    },
    customizable: [
      'colors.accent',
      'colors.primary',
      'colors.onPrimary',
      'decoration',
      'typography.accent',
    ],
  },
  messages: {
    en: {
      'template.hero.honour': 'The honour of your presence is requested at the marriage of',
      'template.date.at': 'at {time}',
      'template.couple.with': 'With the blessing of our families',
      'template.closing.farewell': 'With gratitude and love',
    },
    ar: {
      'template.hero.honour': 'يتشرف بدعوتكم لحضور حفل زفاف',
      'template.date.at': 'الساعة {time}',
      'template.couple.with': 'بمباركة عائلتينا',
      'template.closing.farewell': 'مع خالص الشكر والمحبة',
    },
  },
};
