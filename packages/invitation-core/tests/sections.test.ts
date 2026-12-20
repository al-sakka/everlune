import { describe, expect, it } from 'vitest';
import {
  invitationSchema,
  resolveSections,
  templateManifestSchema,
  unmetRequirements,
} from '../src/index';
import { testInvitation, testManifest } from './helpers';

const manifestWith = (sections: { order: string[]; required?: string[]; allowReorder?: boolean }) =>
  templateManifestSchema.parse(testManifest({ sections: sections as never }));

describe('resolveSections', () => {
  const invitation = invitationSchema.parse(
    testInvitation({
      sections: [
        { type: 'rsvp', data: { action: { kind: 'phone', phone: '+971501234567' } } },
        { type: 'story', data: { paragraphs: ['We met.'] } },
        { type: 'countdown', visible: false },
        { type: 'hero' },
      ],
    }),
  );

  it("uses the template's order when reordering is not allowed", () => {
    const { sections } = resolveSections(
      invitation,
      manifestWith({ order: ['hero', 'story', 'countdown', 'rsvp'] }),
    );
    expect(sections.map((s) => s.type)).toEqual(['hero', 'story', 'rsvp']);
  });

  it("uses the invitation's order when reordering is allowed", () => {
    const { sections } = resolveSections(
      invitation,
      manifestWith({ order: ['hero', 'story', 'countdown', 'rsvp'], allowReorder: true }),
    );
    expect(sections.map((s) => s.type)).toEqual(['rsvp', 'story', 'hero']);
  });

  it('drops unsupported sections with a diagnostic', () => {
    const { sections, diagnostics } = resolveSections(
      invitation,
      manifestWith({ order: ['hero', 'rsvp'] }),
    );
    expect(sections.map((s) => s.type)).toEqual(['hero', 'rsvp']);
    expect(diagnostics).toEqual([
      expect.objectContaining({ code: 'SECTION_UNSUPPORTED', path: 'sections.1' }),
    ]);
  });

  it('adds missing required sections with defaults and forces hidden ones visible', () => {
    const { sections, diagnostics } = resolveSections(
      invitationSchema.parse(testInvitation({ sections: [{ type: 'countdown', visible: false }] })),
      manifestWith({
        order: ['hero', 'countdown', 'details'],
        required: ['hero', 'countdown', 'details'],
      }),
    );
    expect(sections.map((s) => s.type)).toEqual(['hero', 'countdown', 'details']);
    expect(sections[0]).toMatchObject({ type: 'hero', options: { showDate: true } });
    expect(diagnostics.map((d) => d.code).sort()).toEqual([
      'SECTION_REQUIRED_ADDED',
      'SECTION_REQUIRED_ADDED',
      'SECTION_REQUIRED_FORCED_VISIBLE',
    ]);
  });
});

describe('unmetRequirements', () => {
  it('reports missing template content requirements', () => {
    const invitation = invitationSchema.parse(testInvitation({ sections: [{ type: 'hero' }] }));
    expect(unmetRequirements(invitation, ['hero.image', 'gallery.images'])).toHaveLength(2);
    const withImage = invitationSchema.parse(
      testInvitation({
        sections: [
          { type: 'hero', data: { image: { src: '/a.jpg', width: 10, height: 10, alt: '' } } },
        ],
      }),
    );
    expect(unmetRequirements(withImage, ['hero.image'])).toEqual([]);
  });
});
