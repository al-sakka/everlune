import {
  createRenderPipeline,
  createTemplateRegistry,
  type RenderContext,
} from '@everlune/invitation-core';
import type { ReactTemplate } from '../src/index';

export const manifest = {
  id: 'adapter-test',
  version: '1.0.0',
  name: { en: 'Adapter test', ar: 'اختبار' },
  description: { en: 'Adapter test template', ar: 'قالب اختبار' },
  previewImage: { src: '/p.jpg', width: 10, height: 10, alt: 'Preview' },
  supportedLocales: ['en', 'ar'],
  sections: { order: ['hero', 'countdown', 'story', 'gallery'] },
  theme: { defaults: {} },
} as const;

export const invitation = (overrides: Record<string, unknown> = {}) => ({
  schemaVersion: 1,
  id: 'adapter-invite',
  template: { id: 'adapter-test' },
  locale: 'en',
  couple: {
    partner1: { fullName: 'Layla <script>alert(1)</script>' },
    partner2: { fullName: 'Omar' },
  },
  event: {
    date: '2027-06-12',
    startTime: '18:30',
    timeZone: 'Asia/Dubai',
    venue: { name: 'Venue', address: 'Address' },
  },
  sections: [
    { type: 'story', data: { paragraphs: ['First line\nsecond line\n\nNew paragraph'] } },
    {
      type: 'hero',
      data: { image: { src: '/hero.jpg', width: 2400, height: 1600, alt: 'The couple' } },
    },
    { type: 'gallery', data: { images: [{ src: '/g.jpg', width: 800, height: 600, alt: '' }] } },
  ],
  ...overrides,
});

export const prepare = (input: unknown): RenderContext => {
  const registry = createTemplateRegistry<ReactTemplate>();
  registry.register({ manifest, load: () => Promise.reject(new Error('not used')) });
  const result = createRenderPipeline({ registry }).prepareContext(input);
  if (!result.ok) throw result.error;
  return result.value.context;
};
