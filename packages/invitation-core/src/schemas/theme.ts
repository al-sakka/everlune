import { z } from 'zod';
import { SECTION_TYPES } from '../sections/definitions';
import { ARABIC_FONT_IDS, LATIN_FONT_IDS } from '../themes/fonts';
import { hexColor, slug } from './primitives';

/**
 * Theme tokens: the closed vocabulary of visual decisions a customer or template can make.
 * Every leaf is an enum, bounded number or validated hex color, so the CSS generated from
 * a theme can never carry arbitrary text.
 */

const latinFont = z.enum(LATIN_FONT_IDS);
const arabicFont = z.enum(ARABIC_FONT_IDS);

const fontPair = z.strictObject({ latin: latinFont, arabic: arabicFont });

export const COLOR_TOKENS = [
  'background',
  'surface',
  'text',
  'textMuted',
  'primary',
  'onPrimary',
  'accent',
  'border',
] as const;
export type ColorToken = (typeof COLOR_TOKENS)[number];

const colorsShape = Object.fromEntries(COLOR_TOKENS.map((token) => [token, hexColor])) as Record<
  ColorToken,
  typeof hexColor
>;

const sectionStyleSchema = z.strictObject({
  background: hexColor.optional(),
  text: hexColor.optional(),
});

const sectionStylesShape = Object.fromEntries(
  SECTION_TYPES.map((type) => [type, sectionStyleSchema.optional()]),
) as Record<(typeof SECTION_TYPES)[number], z.ZodOptional<typeof sectionStyleSchema>>;

export const themeTokensSchema = z.strictObject({
  colors: z.strictObject(colorsShape),
  typography: z.strictObject({
    heading: fontPair,
    body: fontPair,
    accent: fontPair,
    /** Root font size in px. */
    baseSize: z.number().min(14).max(20),
    /** Modular type-scale ratio. */
    scale: z.number().min(1.1).max(1.5),
    headingWeight: z.union([
      z.literal(300),
      z.literal(400),
      z.literal(500),
      z.literal(600),
      z.literal(700),
    ]),
  }),
  shape: z.strictObject({
    /** Corner radius in px. */
    radius: z.number().min(0).max(32),
    /** Border width in px. */
    borderWidth: z.number().min(0).max(4),
  }),
  spacing: z.strictObject({
    density: z.enum(['compact', 'comfortable', 'spacious']),
  }),
  decoration: z.strictObject({
    /** How prominently templates draw ornaments. Templates interpret the levels. */
    ornament: z.enum(['none', 'subtle', 'rich']),
  }),
  sections: z.strictObject(sectionStylesShape),
});

export type ThemeTokens = z.output<typeof themeTokensSchema>;

/**
 * A partial theme used by template defaults, presets and customer overrides.
 * Validated with the same leaf rules as complete tokens.
 */
export const themePatchSchema = z.strictObject({
  colors: z.strictObject(colorsShape).partial().optional(),
  typography: z
    .strictObject({
      heading: fontPair.partial().optional(),
      body: fontPair.partial().optional(),
      accent: fontPair.partial().optional(),
      baseSize: themeTokensSchema.shape.typography.shape.baseSize.optional(),
      scale: themeTokensSchema.shape.typography.shape.scale.optional(),
      headingWeight: themeTokensSchema.shape.typography.shape.headingWeight.optional(),
    })
    .optional(),
  shape: themeTokensSchema.shape.shape.partial().optional(),
  spacing: themeTokensSchema.shape.spacing.partial().optional(),
  decoration: themeTokensSchema.shape.decoration.partial().optional(),
  sections: z.strictObject(sectionStylesShape).optional(),
});

export type ThemePatch = z.output<typeof themePatchSchema>;
export type ThemePatchInput = z.input<typeof themePatchSchema>;

/** The theme block stored on an invitation. */
export const invitationThemeSchema = z
  .strictObject({
    /** One of the template's named presets. */
    preset: slug.optional(),
    /** Customer overrides, applied last (subject to the template's customization rules). */
    tokens: themePatchSchema.prefault({}),
  })
  .prefault({});

export type InvitationTheme = z.output<typeof invitationThemeSchema>;
