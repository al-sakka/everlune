import type { LocaleDefinition } from '../localization/locales';
import { COLOR_TOKENS, type ThemeTokens } from '../schemas/theme';
import { SECTION_TYPES } from '../sections/definitions';
import { FONT_CATALOG } from './fonts';

/**
 * Converts resolved theme tokens into CSS custom properties. The output is the *only*
 * channel through which theme data reaches CSS: templates read `var(--el-*)` and never
 * receive raw theme values.
 */

export type CssVariableName = `--el-${string}`;
export type CssVariables = Readonly<Record<CssVariableName, string>>;

const kebab = (value: string): string => value.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

const DENSITY_SPACE = { compact: '0.75rem', comfortable: '1rem', spacious: '1.375rem' } as const;
const ORNAMENT_OPACITY = { none: '0', subtle: '0.55', rich: '1' } as const;

/** Typographic adjustments per script. Arabic is cursive: letter-spacing breaks glyph joining. */
const SCRIPT_TYPOGRAPHY = {
  latin: {
    trackingCaps: '0.16em',
    trackingWide: '0.04em',
    lineHeight: '1.65',
    lineHeightHeading: '1.12',
  },
  arabic: { trackingCaps: '0', trackingWide: '0', lineHeight: '1.9', lineHeightHeading: '1.45' },
} as const;

/** Type-scale steps exposed as `--el-step-<n>`. */
export const TYPE_SCALE_STEPS = [-1, 0, 1, 2, 3, 4, 5, 6] as const;

const round = (value: number, digits = 4): string => String(Number(value.toFixed(digits)));

const fontStack = (
  pair: { latin: keyof typeof FONT_CATALOG; arabic: keyof typeof FONT_CATALOG },
  locale: LocaleDefinition,
): string => {
  const latin = FONT_CATALOG[pair.latin];
  const arabic = FONT_CATALOG[pair.arabic];
  // The primary script's font goes first so shared glyphs (digits, punctuation) match the
  // locale; the browser falls back per glyph for the other script in mixed content.
  const [first, second] = locale.script === 'arabic' ? [arabic, latin] : [latin, arabic];
  return `var(${first.cssVariable}), var(${second.cssVariable}), ${first.fallback}`;
};

const SAFE_NAME = /^--el-[a-z0-9-]+$/;
const UNSAFE_VALUE = /[;{}<>\\]|\/\*/;

const assertSafe = (name: string, value: string): void => {
  if (!SAFE_NAME.test(name) || UNSAFE_VALUE.test(value)) {
    // Unreachable with validated tokens; defence in depth against future regressions.
    throw new Error(`Refusing to emit unsafe CSS variable ${name}`);
  }
};

export const themeToCssVariables = (
  tokens: ThemeTokens,
  locale: LocaleDefinition,
): CssVariables => {
  const vars: Record<CssVariableName, string> = {};
  const set = (name: CssVariableName, value: string): void => {
    assertSafe(name, value);
    vars[name] = value;
  };

  for (const token of COLOR_TOKENS) set(`--el-color-${kebab(token)}`, tokens.colors[token]);

  const { typography } = tokens;
  set('--el-font-heading', fontStack(typography.heading, locale));
  set('--el-font-body', fontStack(typography.body, locale));
  set('--el-font-accent', fontStack(typography.accent, locale));
  set('--el-heading-weight', String(typography.headingWeight));

  const baseRem = typography.baseSize / 16;
  for (const step of TYPE_SCALE_STEPS) {
    set(
      `--el-step-${step < 0 ? `n${-step}` : step}`,
      `${round(baseRem * typography.scale ** step)}rem`,
    );
  }

  const script = SCRIPT_TYPOGRAPHY[locale.script];
  set('--el-tracking-caps', script.trackingCaps);
  set('--el-tracking-wide', script.trackingWide);
  set('--el-line-height', script.lineHeight);
  set('--el-line-height-heading', script.lineHeightHeading);

  set('--el-radius', `${tokens.shape.radius}px`);
  set('--el-border-width', `${tokens.shape.borderWidth}px`);
  set('--el-space', DENSITY_SPACE[tokens.spacing.density]);
  set('--el-ornament-opacity', ORNAMENT_OPACITY[tokens.decoration.ornament]);

  for (const type of SECTION_TYPES) {
    const style = tokens.sections[type];
    if (style?.background) set(`--el-section-${type}-bg`, style.background);
    if (style?.text) set(`--el-section-${type}-text`, style.text);
  }

  return vars;
};

/** Serialises variables into a CSS declaration list (for non-React adapters). */
export const serializeCssVariables = (vars: CssVariables): string =>
  Object.entries(vars)
    .map(([name, value]) => `${name}:${value}`)
    .join(';');
