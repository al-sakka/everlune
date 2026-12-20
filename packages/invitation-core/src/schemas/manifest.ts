import { z } from 'zod';
import { SECTION_TYPES } from '../sections/definitions';
import { TEMPLATE_REQUIREMENTS } from '../sections/requirements';
import { imageAssetSchema } from './image';
import { localeSchema } from './invitation';
import { semver, slug, text } from './primitives';
import { themePatchSchema } from './theme';

/**
 * The template contract, framework-independent half: everything the engine needs to know
 * about a template *without* loading its rendering code. Manifests are small, pure data
 * and safe to import eagerly (e.g. for a template gallery).
 */

const localizedText = (max: number) => z.strictObject({ en: text({ max }), ar: text({ max }) });

export const sectionTypeSchema = z.enum(SECTION_TYPES);

/** Template-specific message keys must be namespaced; engine keys may also be re-phrased. */
const messageKey = z.string().regex(/^[a-z][a-zA-Z0-9]*(?:\.[a-zA-Z0-9]+)+$/, {
  error: 'Message keys are dotted identifiers, e.g. template.hero.kicker',
});

export const templateManifestSchema = z.strictObject({
  /** Stable identifier stored on invitations. Never change it after release. */
  id: slug,
  /** Immutable release version. Visual changes that alter published invitations need a new version. */
  version: semver,
  name: localizedText(60),
  description: localizedText(300),
  previewImage: imageAssetSchema,
  supportedLocales: z.array(localeSchema).min(1),
  sections: z.strictObject({
    /** Sections the template implements, in the template's default order. */
    order: z.array(sectionTypeSchema).min(1),
    /** Always rendered, even if the invitation omits or hides them. Must be derivable. */
    required: z.array(sectionTypeSchema).default([]),
    /** When true, the invitation's section order is respected; otherwise `order` wins. */
    allowReorder: z.boolean().default(false),
  }),
  requiredContent: z.array(z.enum(TEMPLATE_REQUIREMENTS)).default([]),
  theme: z.strictObject({
    /** Layered on top of the engine base theme. */
    defaults: themePatchSchema,
    /** Named palettes/typography combinations offered to customers. */
    presets: z
      .record(slug, z.strictObject({ name: localizedText(40), tokens: themePatchSchema }))
      .default({}),
    /**
     * Theme paths customers may override, e.g. `colors.primary`, `typography`, `sections.hero`.
     * Anything not listed is locked to protect the design.
     */
    customizable: z.array(z.string().min(1)).default([]),
  }),
  /** Per-locale message overrides and template-specific (`template.*`) copy. */
  messages: z.partialRecord(localeSchema, z.record(messageKey, text({ max: 300 }))).default({}),
});

export type TemplateManifestInput = z.input<typeof templateManifestSchema>;
export type TemplateManifest = z.output<typeof templateManifestSchema>;
