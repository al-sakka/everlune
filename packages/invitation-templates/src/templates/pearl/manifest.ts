import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Pearl — the pearl divers' sea: sunlight falling through water, slow tides along the foot of
 * every scene, coral, strands of pearls and bubbles that rise as the guest dives deeper. The
 * opening is a scallop shell that lets down its lid on a glowing pearl.
 *
 * Colour roles: `accent` (coral) paints shell, coral and the names (large type only); `primary`
 * (sea) paints the tides, bubbles and the RSVP button; pearls are white warmed with `accent`.
 */
export const pearlManifest: TemplateManifestInput = {
  id: 'pearl',
  version: '1.0.0',
  name: { en: 'Pearl', ar: 'لؤلؤ' },
  description: {
    en: 'Beneath the Gulf. Strands of pearls, coral and slow tides, revealed when a scallop shell opens.',
    ar: 'في أعماق الخليج. عقود لؤلؤ وشعاب مرجانية وأمواج هادئة، تنكشف حين تنفتح الصدفة.',
  },
  previewImage: {
    src: '/templates/pearl/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Pearl template: a round photo ringed with pearls beside script names, above a slow tide',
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
        background: '#f4faf9',
        surface: '#e0f0ef',
        text: '#16363f',
        textMuted: '#43626a',
        primary: '#1d6a78',
        onPrimary: '#ffffff',
        accent: '#b4574f',
        border: '#c5dddc',
      },
      typography: {
        heading: { latin: 'cormorant-garamond', arabic: 'amiri' },
        body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'parisienne', arabic: 'aref-ruqaa' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 28, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // The same sea by night: deep water, pale coral and moonlit pearls.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#06182a',
            surface: '#0f2a43',
            text: '#e8f4f8',
            textMuted: '#a9c6d5',
            primary: '#7fd3d6',
            onPrimary: '#06222c',
            accent: '#f3b3a6',
            border: '#24435d',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'invite you to share the joy of their wedding day',
      'template.closing.farewell': 'With you, the day is a pearl',
    },
    ar: {
      'template.hero.invite': 'يدعوانكم بكل الحب لمشاركتهما فرحة العمر',
      'template.closing.farewell': 'بحضوركم تكتمل فرحتنا',
    },
  },
};
