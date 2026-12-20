import {
  createRenderPipeline,
  createTemplateRegistry,
  type InvitationInput,
  type TemplateManifestInput,
} from '../src/index';

/**
 * Self-contained test data. Core tests deliberately do not import real templates or the
 * fixtures package, so they exercise the engine independent of any presentation layer.
 */

type DeepPartial<T> = { [K in keyof T]?: T[K] extends object ? DeepPartial<T[K]> : T[K] };

export const testManifest = (
  overrides: Partial<TemplateManifestInput> = {},
): TemplateManifestInput => ({
  id: 'test-template',
  version: '1.0.0',
  name: { en: 'Test', ar: 'اختبار' },
  description: { en: 'A template used in tests', ar: 'قالب للاختبار' },
  previewImage: { src: '/templates/test/preview.jpg', width: 1200, height: 900, alt: 'Preview' },
  supportedLocales: ['en', 'ar'],
  sections: {
    order: [
      'hero',
      'couple',
      'story',
      'countdown',
      'details',
      'location',
      'gallery',
      'schedule',
      'rsvp',
      'closing',
    ],
    required: ['hero'],
  },
  theme: {
    defaults: { colors: { primary: '#334455' } },
    presets: {
      night: {
        name: { en: 'Night', ar: 'ليل' },
        tokens: {
          colors: {
            background: '#101010',
            surface: '#1a1a1a',
            text: '#f5f5f5',
            textMuted: '#bdbdbd',
          },
        },
      },
    },
    customizable: ['colors', 'typography.heading'],
  },
  messages: {
    en: { 'template.kicker': 'Hello {name}' },
    ar: { 'template.kicker': 'مرحبا {name}' },
  },
  ...overrides,
});

export const testInvitation = (
  overrides: DeepPartial<InvitationInput> & Record<string, unknown> = {},
): InvitationInput =>
  ({
    schemaVersion: 1,
    id: 'layla-and-omar',
    template: { id: 'test-template' },
    locale: 'en',
    couple: {
      partner1: { fullName: 'Layla Haddad', displayName: 'Layla' },
      partner2: { fullName: 'Omar Khalil', displayName: 'Omar' },
    },
    event: {
      date: '2027-06-12',
      startTime: '18:30',
      endTime: '23:30',
      timeZone: 'Asia/Dubai',
      venue: { name: 'The Pearl Garden', address: 'Jumeirah Beach Road\nDubai' },
    },
    sections: [
      { type: 'hero', data: { tagline: 'Two hearts, one story' } },
      { type: 'countdown' },
      { type: 'details', data: { dressCode: 'Black tie' } },
      {
        type: 'rsvp',
        data: { deadline: '2027-05-01', action: { kind: 'email', email: 'rsvp@example.com' } },
      },
    ],
    ...overrides,
  }) as InvitationInput;

export const testRegistry = (manifest: TemplateManifestInput = testManifest()) => {
  const registry = createTemplateRegistry<{ render: string }>();
  registry.register({ manifest, load: () => Promise.resolve({ render: 'impl' }) });
  return registry;
};

export const testPipeline = (manifest?: TemplateManifestInput) =>
  createRenderPipeline({
    registry: testRegistry(manifest),
    calendarUrl: (id) => `/i/${id}/calendar.ics`,
  });
