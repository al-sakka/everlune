import type { LocaleDefinition } from '../localization/locales';
import type { Diagnostic } from '../models/diagnostics';
import type { TemplateManifest } from '../schemas/manifest';
import type { InvitationTheme, ThemePatch, ThemeTokens } from '../schemas/theme';
import { SECTION_TYPES } from '../sections/definitions';
import { contrastRatio, MIN_LARGE_TEXT_CONTRAST, MIN_TEXT_CONTRAST } from './contrast';
import { themeToCssVariables, type CssVariables } from './css';
import { BASE_THEME } from './defaults';
import { filterPatch, mergeTheme } from './merge';

export interface ResolvedTheme {
  readonly tokens: ThemeTokens;
  readonly cssVariables: CssVariables;
  /** Low-cardinality switches exposed as `data-*` attributes for CSS selectors. */
  readonly attributes: Readonly<Record<`data-${string}`, string>>;
  readonly preset: string | undefined;
}

interface ContrastPair {
  readonly path: string;
  readonly fg: string;
  readonly bg: string;
  readonly min: number;
}

/**
 * Foreground/background pairs whose contrast is checked. `accent` is held to the WCAG
 * large-text / UI-component threshold: templates may use it for decoration, borders and large
 * display text, but body-size text must use `text` or `textMuted`.
 */
export const contrastPairs = (tokens: ThemeTokens): ContrastPair[] => {
  const { colors } = tokens;
  const pairs: ContrastPair[] = [
    { path: 'colors.text', fg: colors.text, bg: colors.background, min: MIN_TEXT_CONTRAST },
    {
      path: 'colors.textMuted',
      fg: colors.textMuted,
      bg: colors.background,
      min: MIN_TEXT_CONTRAST,
    },
    { path: 'colors.text', fg: colors.text, bg: colors.surface, min: MIN_TEXT_CONTRAST },
    { path: 'colors.onPrimary', fg: colors.onPrimary, bg: colors.primary, min: MIN_TEXT_CONTRAST },
    {
      path: 'colors.accent',
      fg: colors.accent,
      bg: colors.background,
      min: MIN_LARGE_TEXT_CONTRAST,
    },
  ];
  for (const type of SECTION_TYPES) {
    const style = tokens.sections[type];
    if (style?.background || style?.text) {
      pairs.push({
        path: `sections.${type}`,
        fg: style.text ?? colors.text,
        bg: style.background ?? colors.background,
        min: MIN_TEXT_CONTRAST,
      });
    }
  }
  return pairs;
};

export const checkContrast = (tokens: ThemeTokens): Diagnostic[] =>
  contrastPairs(tokens)
    .map((pair) => ({ ...pair, ratio: contrastRatio(pair.fg, pair.bg) }))
    .filter((pair) => pair.ratio < pair.min)
    .map((pair) => ({
      severity: 'warning' as const,
      code: 'THEME_LOW_CONTRAST' as const,
      path: `theme.${pair.path}`,
      message: `Contrast ${pair.fg} on ${pair.bg} is ${pair.ratio.toFixed(2)}:1 (minimum ${pair.min}:1)`,
    }));

/**
 * Merges the theme layers with explicit precedence (lowest first):
 *
 *   1. Engine base theme          (BASE_THEME, complete)
 *   2. Template defaults          (manifest.theme.defaults)
 *   3. Template preset            (manifest.theme.presets[invitation.theme.preset])
 *   4. Customer overrides         (invitation.theme.tokens, filtered by manifest.theme.customizable)
 *
 * Locale-derived typography (font-stack order, tracking, line height) is applied when
 * generating CSS variables and never overrides a token value.
 */
export const resolveTheme = (
  manifest: TemplateManifest,
  theme: InvitationTheme,
  locale: LocaleDefinition,
): { theme: ResolvedTheme; diagnostics: Diagnostic[] } => {
  const diagnostics: Diagnostic[] = [];
  const layers: ThemePatch[] = [manifest.theme.defaults];

  let preset: string | undefined;
  if (theme.preset !== undefined) {
    const presetDef = manifest.theme.presets[theme.preset];
    if (presetDef) {
      layers.push(presetDef.tokens);
      preset = theme.preset;
    } else {
      diagnostics.push({
        severity: 'warning',
        code: 'THEME_PRESET_UNKNOWN',
        path: 'theme.preset',
        message: `Template "${manifest.id}" has no preset "${theme.preset}"; using template defaults`,
      });
    }
  }

  const { allowed, rejected } = filterPatch(theme.tokens, manifest.theme.customizable);
  layers.push(allowed);
  for (const path of rejected) {
    diagnostics.push({
      severity: 'warning',
      code: 'THEME_CUSTOMIZATION_REJECTED',
      path: `theme.tokens.${path}`,
      message: `Template "${manifest.id}" does not allow customizing "${path}"; override ignored`,
    });
  }

  const tokens = mergeTheme(BASE_THEME, ...layers);
  diagnostics.push(...checkContrast(tokens));

  return {
    theme: {
      tokens,
      cssVariables: themeToCssVariables(tokens, locale),
      attributes: {
        'data-ornament': tokens.decoration.ornament,
        'data-density': tokens.spacing.density,
      },
      preset,
    },
    diagnostics,
  };
};
