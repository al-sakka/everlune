import type { TemplateManifestInput } from '@everlune/invitation-core';

/**
 * Floral — a romantic garden invitation: blush paper, dusty-rose blossoms and sage leaves,
 * script names and an arched, image-led hero. Pure data; safe to import eagerly.
 *
 * Colour roles: `accent` paints blossoms and large script type (≥24px only); `primary` paints
 * leaves, stems and the filled RSVP button. Body-size text always uses `text`/`textMuted`.
 */
export const floralManifest: TemplateManifestInput = {
  id: 'floral',
  version: '2.0.0',
  name: { en: 'Floral', ar: 'زهور' },
  description: {
    en: 'Hand-drawn flowers surround your names in script. An arched portrait opens into a gallery of your favourite pictures.',
    ar: 'تحيط أزهار مرسومة يدويًا باسميكما، وتظهر صورتكما في إطار مقوّس قبل ألبوم صوركما المفضّلة.',
  },
  previewImage: {
    src: '/templates/floral/preview.jpg',
    width: 1200,
    height: 900,
    alt: 'Floral template: script names beneath an arched photo framed by blossoms',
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
    /*
     * Fixed order on purpose: the design is a narrative arc — meet the couple, hear their
     * story, then the practical details, then memories, the reply and a farewell — and its
     * alternating blush bands and sprig dividers are composed for that sequence. Customers
     * still choose which sections appear.
     */
    allowReorder: false,
  },
  theme: {
    defaults: {
      colors: {
        background: '#fbf6f3',
        surface: '#f4e8e4',
        text: '#3b2c30',
        textMuted: '#6b5459',
        primary: '#5b7560',
        onPrimary: '#ffffff',
        accent: '#b0697a',
        border: '#e8d3cf',
      },
      typography: {
        heading: { latin: 'playfair-display', arabic: 'amiri' },
        body: { latin: 'lora', arabic: 'amiri' },
        accent: { latin: 'great-vibes', arabic: 'aref-ruqaa' },
        headingWeight: 400,
        scale: 1.25,
      },
      shape: { radius: 18, borderWidth: 1 },
      spacing: { density: 'comfortable' },
      decoration: { ornament: 'rich' },
    },
    presets: {
      /*
       * Dark mode: the same garden at night. Plum-black paper, moonlit rose blossoms and pale
       * sage leaves. Every Floral colour derives from these tokens, so no stylesheet changes.
       */
      dark: {
        name: { en: 'Dark', ar: 'داكن' },
        tokens: {
          colors: {
            background: '#1b1417',
            surface: '#2a1f24',
            text: '#f4e8ea',
            textMuted: '#c8b2b8',
            primary: '#93b298',
            onPrimary: '#1b1417',
            accent: '#e6a5b4',
            border: '#45343a',
          },
        },
      },
      lavender: {
        name: { en: 'Lavender', ar: 'لافندر' },
        tokens: {
          colors: {
            background: '#f8f5fb',
            surface: '#eee7f5',
            text: '#342e44',
            textMuted: '#615774',
            primary: '#5d7563',
            accent: '#8d72b4',
            border: '#ddd2ea',
          },
        },
      },
      sage: {
        name: { en: 'Sage', ar: 'مريمية' },
        tokens: {
          colors: {
            background: '#f5f8f2',
            surface: '#e7eee2',
            text: '#2e3a2f',
            textMuted: '#56685a',
            primary: '#4d6b51',
            accent: '#a5694c',
            border: '#d3dfcd',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
  },
  messages: {
    en: {
      'template.hero.invite': 'invite you to celebrate their wedding',
      'template.closing.farewell': 'See you among the flowers',
    },
    ar: {
      'template.hero.invite': 'يتشرفان بدعوتكم لمشاركتهما فرحة زفافهما',
      'template.closing.farewell': 'نلقاكم بين الزهور',
    },
  },
};
