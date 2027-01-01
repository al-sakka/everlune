import { describe, expect, it, vi } from 'vitest';
import {
  buildCalendarFile,
  createRenderPipeline,
  createTemplateRegistry,
  type PipelineStage,
} from '../src/index';
import { testInvitation, testManifest, testPipeline, testRegistry } from './helpers';

const prepareOk = (input: unknown, pipeline = testPipeline()) => {
  const result = pipeline.prepareContext(input);
  if (!result.ok) throw result.error;
  return result.value.context;
};

describe('render pipeline', () => {
  it('builds a complete, localised render context', () => {
    const context = prepareOk(testInvitation());
    expect(context.template).toEqual({ id: 'test-template', version: '1.0.0' });
    expect(context.document).toEqual({
      lang: 'en',
      dir: 'ltr',
      title: 'Layla & Omar — June 12, 2027',
      description:
        'You are invited to the wedding of Layla & Omar on Saturday, June 12, 2027 at The Pearl Garden.',
    });
    expect(context.event).toMatchObject({
      dateLong: 'Saturday, June 12, 2027',
      startTimeLabel: '6:30 PM',
      startsAt: Date.UTC(2027, 5, 12, 14, 30),
      endsAt: Date.UTC(2027, 5, 12, 19, 30),
    });
    expect(context.event.venue.mapUrl).toBe(
      'https://www.google.com/maps/search/?api=1&query=The%20Pearl%20Garden%2C%20Jumeirah%20Beach%20Road%2C%20Dubai',
    );
    expect(context.sections.map((s) => s.type)).toEqual(['hero', 'countdown', 'details', 'rsvp']);
    expect(context.theme.cssVariables['--el-color-primary']).toBe('#334455');
  });

  it('resolves section presentation data', () => {
    const context = prepareOk(testInvitation());
    const byType = Object.fromEntries(context.sections.map((s) => [s.type, s]));
    expect(byType['hero']).toMatchObject({
      title: 'Layla & Omar',
      tagline: 'Two hearts, one story',
    });
    expect(byType['countdown']).toMatchObject({
      targetEpochMs: Date.UTC(2027, 5, 12, 14, 30),
      title: 'Until we celebrate',
    });
    expect(byType['details']).toMatchObject({
      timeLabel: '6:30 PM – 11:30 PM',
      calendarUrl: '/i/layla-and-omar/calendar.ics',
    });
    expect(byType['rsvp']).toMatchObject({
      deadline: { isoDate: '2027-05-01', label: 'May 1, 2027' },
      action: {
        kind: 'email',
        label: 'Reply by email',
        href: 'mailto:rsvp@example.com?subject=RSVP%20%E2%80%94%20Layla%20%26%20Omar',
      },
    });
  });

  it('renders Arabic with RTL direction and Arabic copy', () => {
    const context = prepareOk(
      testInvitation({
        locale: 'ar',
        couple: {
          partner1: { fullName: 'ليلى حداد', displayName: 'ليلى' },
          partner2: { fullName: 'عمر خليل', displayName: 'عمر' },
        },
      }),
    );
    expect(context.document.dir).toBe('rtl');
    expect(context.document.lang).toBe('ar');
    expect(context.locale.intlLocale).toBe('ar-u-ca-gregory-nu-arab');
    expect(context.sections[0]?.title).toBe('ليلى وعمر');
    expect(context.event.startTimeLabel).toMatch(/٦:٣٠/);
    expect(context.theme.cssVariables['--el-font-body']).toMatch(
      /^var\(--el-font-src-ibm-plex-sans-arabic\)/,
    );
  });

  it('points to gift ideas without giving away what the couple wrote', () => {
    const pipeline = createRenderPipeline({
      registry: testRegistry(),
      giftsUrl: (id) => `/i/${id}/gifts`,
    });
    const gifts = { partner1: { note: 'Gold, not silver' } };
    const context = prepareOk(testInvitation({ gifts }), pipeline);
    expect(context.giftsUrl).toBe('/i/layla-and-omar/gifts');
    expect(JSON.stringify(context)).not.toContain('Gold');
    expect(prepareOk(testInvitation(), pipeline)).not.toHaveProperty('giftsUrl');
  });

  it('is deterministic for identical input', () => {
    const a = prepareOk(testInvitation());
    const b = prepareOk(structuredClone(testInvitation()));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('includes template messages and lets them override engine copy', () => {
    const context = prepareOk(
      testInvitation(),
      testPipeline(
        testManifest({
          messages: {
            en: { 'section.countdown.title': 'Soon' },
            ar: { 'section.countdown.title': 'قريباً' },
          },
        }),
      ),
    );
    expect(context.sections.find((s) => s.type === 'countdown')?.title).toBe('Soon');
  });

  it('honours a template override (preview)', () => {
    const registry = testRegistry();
    registry.register({
      manifest: testManifest({ id: 'other' }),
      load: async () => ({ render: 'other' }),
    });
    const pipeline = createRenderPipeline({ registry });
    const result = pipeline.prepareContext(testInvitation(), { templateOverride: { id: 'other' } });
    expect(result.ok && result.value.context.template.id).toBe('other');
  });

  it.each([
    ['INVALID_INVITATION', testInvitation({ id: 'NOT A SLUG' })],
    ['TEMPLATE_NOT_FOUND', testInvitation({ template: { id: 'missing' } })],
    [
      'TEMPLATE_VERSION_NOT_FOUND',
      testInvitation({ template: { id: 'test-template', version: '9' } }),
    ],
  ])('fails with %s', (code, input) => {
    const result = testPipeline().prepareContext(input);
    expect(!result.ok && result.error.code).toBe(code);
  });

  it('fails when the template does not support the locale', () => {
    const result = testPipeline(
      testManifest({ supportedLocales: ['en'], messages: {} }),
    ).prepareContext(testInvitation({ locale: 'ar' }));
    expect(!result.ok && result.error.code).toBe('LOCALE_NOT_SUPPORTED');
  });

  it('fails when template content requirements are unmet', () => {
    const result = testPipeline(testManifest({ requiredContent: ['hero.image'] })).prepareContext(
      testInvitation(),
    );
    expect(!result.ok && result.error.code).toBe('TEMPLATE_REQUIREMENT_UNMET');
  });

  it('loads the template implementation and reports stage timings', async () => {
    const stages: PipelineStage[] = [];
    const pipeline = createRenderPipeline({
      registry: testRegistry(),
      onStage: (stage) => stages.push(stage),
    });
    const result = await pipeline.load({ load: async () => testInvitation() }, 'layla-and-omar');
    expect(result.ok && result.value.template).toEqual({ render: 'impl' });
    expect(stages).toEqual([
      'load',
      'validate',
      'resolveTemplate',
      'resolveLocale',
      'resolveTheme',
      'resolveSections',
      'buildContext',
      'loadTemplate',
    ]);
  });

  it('distinguishes missing invitations from source failures', async () => {
    const pipeline = testPipeline();
    const missing = await pipeline.load({ load: async () => undefined }, 'x');
    expect(!missing.ok && missing.error.code).toBe('INVITATION_NOT_FOUND');
    const broken = await pipeline.load({ load: () => Promise.reject(new Error('db down')) }, 'x');
    expect(!broken.ok && broken.error.code).toBe('SOURCE_FAILED');
  });

  it('converts template load failures into errors instead of throwing', async () => {
    const registry = createTemplateRegistry();
    registry.register({ manifest: testManifest(), load: () => Promise.reject(new Error('boom')) });
    const result = await createRenderPipeline({ registry }).prepare(testInvitation());
    expect(!result.ok && result.error.code).toBe('TEMPLATE_LOAD_FAILED');
  });

  it('applies the image resolver to every image', () => {
    const resolveImage = vi.fn((asset: { src: string }) => ({
      src: `${asset.src}?opt`,
      srcSet: `${asset.src}?w=640 640w`,
    }));
    const pipeline = createRenderPipeline({ registry: testRegistry(), resolveImage });
    const result = pipeline.prepareContext(
      testInvitation({
        sections: [
          {
            type: 'hero',
            data: {
              image: {
                src: '/hero.jpg',
                width: 2400,
                height: 1600,
                alt: 'Us',
                focalPoint: { x: 30, y: 60 },
              },
            },
          },
          {
            type: 'gallery',
            data: { images: [{ src: '/g1.jpg', width: 800, height: 1200, alt: '' }] },
          },
        ],
      }),
    );
    if (!result.ok) throw result.error;
    expect(resolveImage).toHaveBeenCalledTimes(2);
    expect(result.value.context.sections[0]).toMatchObject({
      image: {
        src: '/hero.jpg?opt',
        srcSet: '/hero.jpg?w=640 640w',
        objectPosition: '30% 60%',
        width: 2400,
      },
    });
  });

  it('resolves optional milestone photos for the story timeline', () => {
    const pipeline = createRenderPipeline({ registry: testRegistry() });
    const result = pipeline.prepareContext(
      testInvitation({
        sections: [
          { type: 'hero', data: {} },
          {
            type: 'story',
            data: {
              paragraphs: ['Once upon a time.'],
              milestones: [
                {
                  label: '1996',
                  title: 'Where it began',
                  photo: { src: '/kid.jpg', width: 960, height: 1200, alt: 'As a child' },
                },
                { label: '2019', title: 'First meeting' },
              ],
            },
          },
        ],
      }),
    );
    if (!result.ok) throw result.error;
    const story = result.value.context.sections.find((s) => s.type === 'story');
    if (story?.type !== 'story') throw new Error('story missing');
    expect(story.milestones[0]?.photo).toMatchObject({ src: '/kid.jpg', alt: 'As a child' });
    expect(story.milestones[1]).not.toHaveProperty('photo');
  });

  it('resolves the optional childhood photo that opens the story', () => {
    const pipeline = createRenderPipeline({ registry: testRegistry() });
    const storyWith = (data: Record<string, unknown>) =>
      testInvitation({
        sections: [
          { type: 'hero', data: {} },
          { type: 'story', data: { paragraphs: ['Once upon a time.'], ...data } },
        ],
      });
    const read = (input: ReturnType<typeof storyWith>) => {
      const result = pipeline.prepareContext(input);
      if (!result.ok) throw result.error;
      const story = result.value.context.sections.find((s) => s.type === 'story');
      if (story?.type !== 'story') throw new Error('story missing');
      return story;
    };
    const childhood = { src: '/kids.webp', width: 1024, height: 768, alt: 'The two of us' };
    expect(read(storyWith({ childhood })).childhood).toMatchObject({
      src: '/kids.webp',
      alt: 'The two of us',
    });
    expect(read(storyWith({}))).not.toHaveProperty('childhood');
  });
});

describe('buildCalendarFile', () => {
  it('produces a valid, deterministic iCalendar document', () => {
    const context = prepareOk(testInvitation());
    const ics = buildCalendarFile(context, {
      url: 'https://everlune.example/i/layla-and-omar',
      uidDomain: 'everlune.example',
    });
    expect(ics).toBe(
      buildCalendarFile(context, {
        url: 'https://everlune.example/i/layla-and-omar',
        uidDomain: 'everlune.example',
      }),
    );
    expect(ics).toContain('DTSTART:20270612T143000Z\r\n');
    expect(ics).toContain('DTEND:20270612T193000Z\r\n');
    expect(ics).toContain('SUMMARY:Wedding of Layla & Omar\r\n');
    expect(ics).toContain('LOCATION:The Pearl Garden\\, Jumeirah Beach Road\\nDubai\r\n');
    expect(ics).toContain('UID:layla-and-omar@everlune.example');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('folds long lines at 75 octets without splitting characters', () => {
    const context = prepareOk(
      testInvitation({
        locale: 'ar',
        event: {
          date: '2027-06-12',
          startTime: '23:00',
          endTime: '02:00',
          timeZone: 'Asia/Dubai',
          venue: {
            name: 'قاعة اللؤلؤة الكبرى للاحتفالات والمناسبات السعيدة',
            address: 'شارع الشاطئ، جميرا، دبي، الإمارات العربية المتحدة',
          },
        },
      }),
    );
    const ics = buildCalendarFile(context);
    for (const line of ics.split('\r\n')) {
      expect(Buffer.byteLength(line, 'utf8')).toBeLessThanOrEqual(75);
    }
    // End time past midnight rolls over to the next day.
    expect(ics).toContain('DTEND:20270612T220000Z');
    const unfolded = ics.replace(/\r\n /g, '');
    expect(unfolded).toContain('قاعة اللؤلؤة الكبرى للاحتفالات والمناسبات السعيدة');
  });
});
