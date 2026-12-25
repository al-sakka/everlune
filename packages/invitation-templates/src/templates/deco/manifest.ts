import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Deco — a grand hotel in 1926: gilt sunbursts, stepped ziggurat frames, a jazz-age clock and
 * uppercase names like a sign over the door. The opening is the hotel lift: the dial sweeps to
 * your floor and two lacquered doors slide apart.
 *
 * Colour roles: `accent` (gilt) paints every line, ray, frame and the names (large type only);
 * `primary` fills the RSVP button; body text always uses `text`/`textMuted`.
 */
export const decoManifest: TemplateManifestInput = {
  id: 'deco',
  version: '1.0.0',
  name: { en: 'Deco', ar: 'آرت ديكو' },
  description: {
    en: 'Nineteen-twenties glamour. Gilt sunbursts, stepped frames and lacquered lift doors that part onto your story.',
    ar: 'أناقة عشرينيات القرن الماضي. أشعة مذهبة وإطارات مدرجة وأبواب مصعد مطلية تنفتح على حكايتكما.',
  },
  previewImage: {
    src: '/templates/deco/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Deco template: uppercase names beside a photo in a stepped gold frame, over a sunburst',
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
        background: '#faf6ec',
        surface: '#f1e8d3',
        text: '#1d1b17',
        textMuted: '#5b5343',
        primary: '#1f1d1a',
        onPrimary: '#f7edd2',
        accent: '#8e6518',
        border: '#dccfae',
      },
      typography: {
        heading: { latin: 'poiret-one', arabic: 'reem-kufi' },
        body: { latin: 'jost', arabic: 'ibm-plex-sans-arabic' },
        accent: { latin: 'poiret-one', arabic: 'reem-kufi' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 0, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      // The same lobby after dark: black lacquer, with the gilt lit from below.
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#0e0e10',
            surface: '#1a1a1e',
            text: '#f6efdd',
            textMuted: '#c4b999',
            primary: '#d9b461',
            onPrimary: '#14130f',
            accent: '#d9b461',
            border: '#3d3623',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'request the pleasure of your company at their wedding',
      'template.closing.farewell': 'The evening awaits you',
    },
    ar: {
      'template.hero.invite': 'يسرهما أن تشاركوهما ليلة زفافهما',
      'template.closing.farewell': 'ليلتنا بكم أجمل',
    },
  },
};
