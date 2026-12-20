import type { Invitation } from '../schemas/invitation';
import type { SectionOf } from '../schemas/sections';

/**
 * Content a template may demand beyond the base invitation schema, e.g. a photo-led
 * template that cannot work without a hero image. Checked before rendering.
 */
export const TEMPLATE_REQUIREMENTS = ['hero.image', 'couple.photos', 'gallery.images'] as const;
export type TemplateRequirement = (typeof TEMPLATE_REQUIREMENTS)[number];

const findSection = <T extends Invitation['sections'][number]['type']>(
  invitation: Invitation,
  type: T,
): SectionOf<T> | undefined =>
  invitation.sections.find((section): section is SectionOf<T> => section.type === type);

const CHECKS: Readonly<Record<TemplateRequirement, (invitation: Invitation) => boolean>> = {
  'hero.image': (inv) => findSection(inv, 'hero')?.data.image !== undefined,
  'couple.photos': (inv) => {
    const couple = findSection(inv, 'couple');
    return couple?.data.partner1.photo !== undefined && couple.data.partner2.photo !== undefined;
  },
  'gallery.images': (inv) => {
    const gallery = findSection(inv, 'gallery');
    return gallery?.visible === true;
  },
};

const DESCRIPTIONS: Readonly<Record<TemplateRequirement, string>> = {
  'hero.image': 'a hero image (sections[type=hero].data.image)',
  'couple.photos': 'photos of both partners (sections[type=couple].data.partner1/2.photo)',
  'gallery.images': 'a visible gallery section with images',
};

/** Returns human-readable descriptions of unmet requirements (empty when satisfied). */
export const unmetRequirements = (
  invitation: Invitation,
  requirements: readonly TemplateRequirement[],
): string[] =>
  requirements.filter((req) => !CHECKS[req](invitation)).map((req) => DESCRIPTIONS[req]);
