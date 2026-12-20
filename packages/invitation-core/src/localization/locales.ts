/**
 * Locale definitions. Adding a locale means: add it here, add a message catalog,
 * and let templates opt in via `supportedLocales`.
 */
export const SUPPORTED_LOCALES = ['en', 'ar'] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export type TextDirection = 'ltr' | 'rtl';
export type Numerals = 'native' | 'latin';

export interface LocaleDefinition {
  readonly code: Locale;
  readonly dir: TextDirection;
  /** Script used for font-stack ordering and typographic adjustments. */
  readonly script: 'latin' | 'arabic';
  /** ICU numbering system used when `numerals` is `native`. */
  readonly nativeNumberingSystem: string;
}

export const LOCALE_DEFINITIONS: Readonly<Record<Locale, LocaleDefinition>> = {
  en: { code: 'en', dir: 'ltr', script: 'latin', nativeNumberingSystem: 'latn' },
  ar: { code: 'ar', dir: 'rtl', script: 'arabic', nativeNumberingSystem: 'arab' },
};

export const isLocale = (value: string): value is Locale =>
  (SUPPORTED_LOCALES as readonly string[]).includes(value);

/**
 * BCP 47 tag passed to every Intl API. The Gregorian calendar is pinned explicitly:
 * some Arabic regional locales (e.g. ar-SA) default to the Islamic calendar.
 */
export const intlLocaleTag = (locale: Locale, numerals: Numerals): string => {
  const def = LOCALE_DEFINITIONS[locale];
  const nu = numerals === 'native' ? def.nativeNumberingSystem : 'latn';
  return `${locale}-u-ca-gregory-nu-${nu}`;
};
