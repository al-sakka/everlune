import { describe, expect, it } from 'vitest';
import {
  BASE_THEME,
  contrastRatio,
  filterPatch,
  LOCALE_DEFINITIONS,
  mergeTheme,
  resolveTheme,
  serializeCssVariables,
  templateManifestSchema,
  themeToCssVariables,
} from '../src/index';
import { testManifest } from './helpers';

const manifest = templateManifestSchema.parse(testManifest());

describe('mergeTheme', () => {
  it('applies patches left to right without mutating inputs', () => {
    const snapshot = JSON.stringify(BASE_THEME);
    const merged = mergeTheme(
      BASE_THEME,
      { colors: { primary: '#111111' } },
      { colors: { primary: '#222222' } },
    );
    expect(merged.colors.primary).toBe('#222222');
    expect(merged.colors.background).toBe(BASE_THEME.colors.background);
    expect(JSON.stringify(BASE_THEME)).toBe(snapshot);
  });

  it('merges nested font pairs leaf by leaf', () => {
    const merged = mergeTheme(BASE_THEME, { typography: { heading: { arabic: 'aref-ruqaa' } } });
    expect(merged.typography.heading).toEqual({
      latin: 'cormorant-garamond',
      arabic: 'aref-ruqaa',
    });
  });
});

describe('filterPatch', () => {
  it('keeps allowed paths and reports rejected ones', () => {
    const { allowed, rejected } = filterPatch(
      {
        colors: { primary: '#000000' },
        typography: { heading: { latin: 'lora' }, baseSize: 18 },
        shape: { radius: 0 },
      },
      ['colors', 'typography.heading'],
    );
    expect(allowed).toEqual({
      colors: { primary: '#000000' },
      typography: { heading: { latin: 'lora' } },
    });
    expect(rejected).toEqual(['typography.baseSize', 'shape.radius']);
  });

  it('matches on segment boundaries only', () => {
    const { rejected } = filterPatch({ colors: { textMuted: '#000000' } }, ['colors.text']);
    expect(rejected).toEqual(['colors.textMuted']);
  });
});

describe('resolveTheme precedence', () => {
  it('layers base < template defaults < preset < customer', () => {
    const { theme, diagnostics } = resolveTheme(
      manifest,
      { preset: 'night', tokens: { colors: { background: '#0b0b0b' } } },
      LOCALE_DEFINITIONS.en,
    );
    expect(theme.tokens.colors.primary).toBe('#334455'); // template default
    expect(theme.tokens.colors.surface).toBe('#1a1a1a'); // preset
    expect(theme.tokens.colors.background).toBe('#0b0b0b'); // customer
    expect(theme.tokens.shape).toEqual(BASE_THEME.shape); // base
    expect(theme.preset).toBe('night');
    expect(diagnostics.filter((d) => d.code !== 'THEME_LOW_CONTRAST')).toEqual([]);
  });

  it('ignores locked customizations with a diagnostic', () => {
    const { theme, diagnostics } = resolveTheme(
      manifest,
      { tokens: { shape: { radius: 30 } } },
      LOCALE_DEFINITIONS.en,
    );
    expect(theme.tokens.shape.radius).toBe(BASE_THEME.shape.radius);
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'THEME_CUSTOMIZATION_REJECTED',
        path: 'theme.tokens.shape.radius',
      }),
    );
  });

  it('falls back to defaults for an unknown preset', () => {
    const { theme, diagnostics } = resolveTheme(
      manifest,
      { preset: 'missing', tokens: {} },
      LOCALE_DEFINITIONS.en,
    );
    expect(theme.preset).toBeUndefined();
    expect(diagnostics).toContainEqual(expect.objectContaining({ code: 'THEME_PRESET_UNKNOWN' }));
  });

  it('warns about low-contrast customer colors', () => {
    const { diagnostics } = resolveTheme(
      manifest,
      { tokens: { colors: { text: '#eeeeee' } } },
      LOCALE_DEFINITIONS.en,
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({ code: 'THEME_LOW_CONTRAST', path: 'theme.colors.text' }),
    );
  });
});

describe('themeToCssVariables', () => {
  it('emits color, typography and spacing variables', () => {
    const vars = themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.en);
    expect(vars['--el-color-text-muted']).toBe(BASE_THEME.colors.textMuted);
    expect(vars['--el-color-on-primary']).toBe(BASE_THEME.colors.onPrimary);
    expect(vars['--el-step-0']).toBe('1.0625rem');
    expect(vars['--el-step-n1']).toBe('0.85rem');
    expect(vars['--el-space']).toBe('1rem');
  });

  it('orders font stacks by locale script', () => {
    const en = themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.en);
    const ar = themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.ar);
    expect(en['--el-font-heading']).toMatch(
      /^var\(--el-font-src-cormorant-garamond\), var\(--el-font-src-amiri\)/,
    );
    expect(ar['--el-font-heading']).toMatch(
      /^var\(--el-font-src-amiri\), var\(--el-font-src-cormorant-garamond\)/,
    );
  });

  it('disables letter-spacing for Arabic (cursive joining)', () => {
    expect(themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.ar)['--el-tracking-caps']).toBe('0');
    expect(themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.en)['--el-tracking-caps']).not.toBe(
      '0',
    );
  });

  it('emits section variables only when set', () => {
    const vars = themeToCssVariables(
      mergeTheme(BASE_THEME, { sections: { hero: { background: '#000000' } } }),
      LOCALE_DEFINITIONS.en,
    );
    expect(vars['--el-section-hero-bg']).toBe('#000000');
    expect(vars['--el-section-hero-text']).toBeUndefined();
    expect(Object.keys(vars).filter((k) => k.startsWith('--el-section-'))).toHaveLength(1);
  });

  it('never emits characters that could break out of a declaration', () => {
    const css = serializeCssVariables(themeToCssVariables(BASE_THEME, LOCALE_DEFINITIONS.ar));
    for (const declaration of css.split(';')) {
      expect(declaration).toMatch(/^--el-[a-z0-9-]+:[^;{}<>\\]+$/);
    }
  });

  it('refuses unsafe values even if validation were bypassed', () => {
    const tampered = mergeTheme(BASE_THEME, { colors: { primary: 'red;} body{display:none' } });
    expect(() => themeToCssVariables(tampered, LOCALE_DEFINITIONS.en)).toThrow(/unsafe CSS/);
  });
});

describe('contrastRatio', () => {
  it('matches WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
  });
});

describe('accent contrast', () => {
  it('holds accent to the large-text threshold', () => {
    const { diagnostics } = resolveTheme(
      manifest,
      { tokens: { colors: { accent: '#dddddd' } } },
      LOCALE_DEFINITIONS.en,
    );
    expect(diagnostics).toContainEqual(
      expect.objectContaining({
        code: 'THEME_LOW_CONTRAST',
        path: 'theme.colors.accent',
        message: expect.stringContaining('minimum 3:1') as string,
      }),
    );
    const ok = resolveTheme(
      manifest,
      { tokens: { colors: { accent: '#8a7a5c' } } },
      LOCALE_DEFINITIONS.en,
    );
    expect(ok.diagnostics.filter((d) => d.path === 'theme.colors.accent')).toEqual([]);
  });
});
