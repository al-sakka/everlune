import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Voyage — two people, one itinerary: photographs are postage stamps with a postmark across the
 * corner, paper planes cross a map grid, the schedule is a departures board and the details are
 * printed on boarding passes. The opening is a boarding pass whose stub tears off.
 *
 * Colour roles: `accent` (airmail red) paints ink, routes and planes; `primary` (airmail blue)
 * fills the RSVP button and tints the skyline; the split-flap boards stay lit in both moods.
 */
export const voyageManifest: TemplateManifestInput = {
  id: 'voyage',
  version: '1.0.0',
  name: { en: 'Voyage', ar: 'رحلة' },
  description: {
    en: 'A love letter by airmail. Photo stamps, paper planes and a departures board, opened by tearing a boarding pass.',
    ar: 'تنفتح رسالة الحب عند قطع تذكرة السفر، وتزيّنها طوابع بصوركما وطائرات ورقية ولوحة لمواعيد الرحلات.',
  },
  previewImage: {
    src: '/templates/voyage/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Voyage template: a tilted photo stamp with a postmark above bold serif names, over a city skyline',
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
        background: '#f7f1e3',
        surface: '#ece2cb',
        text: '#22303f',
        textMuted: '#53606b',
        primary: '#1f4468',
        onPrimary: '#ffffff',
        accent: '#b8402f',
        border: '#d6c7a5',
      },
      typography: {
        heading: { latin: 'dm-serif-display', arabic: 'reem-kufi' },
        body: { latin: 'courier-prime', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'dm-serif-display', arabic: 'reem-kufi' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 8, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // The night flight: a dim cabin, runway amber and stamps that glow like windows.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#1a1715',
            surface: '#28231f',
            text: '#f3e9d6',
            textMuted: '#c3b59d',
            primary: '#e9b44c',
            onPrimary: '#1f180c',
            accent: '#ec7a5c',
            border: '#483f36',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite':
        'request the pleasure of your company on the first day of their journey',
      'template.closing.farewell': 'Next stop: forever',
    },
    ar: {
      'template.hero.invite': 'يدعوانكم لحضور أول أيام رحلتهما معًا',
      'template.closing.farewell': 'المحطة القادمة: العمر كله',
    },
  },
};
