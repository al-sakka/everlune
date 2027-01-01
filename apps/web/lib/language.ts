import { LOCALE_DEFINITIONS, SUPPORTED_LOCALES, type Locale } from '@everlune/invitation-core';

/**
 * The two languages of Everlune's own pages. They are the invitations' locales too, but each is
 * chosen on its own: an Arabic website can make an English invitation, and the other way round.
 */
export type Language = Locale;
export const LANGUAGES = SUPPORTED_LOCALES;
export const DEFAULT_LANGUAGE: Language = 'en';

/** The same thing in both languages, kept side by side so neither is ever missing. */
export interface Both<T> {
  readonly en: T;
  readonly ar: T;
}
export type Words = Both<string>;

/** Builds a text that depends on the language piece by piece. */
export const inBoth = <T>(make: (language: Language) => T): Both<T> => ({
  en: make('en'),
  ar: make('ar'),
});

export const isLanguage = (value: unknown): value is Language => value === 'en' || value === 'ar';

export const directionOf = (language: Language) => LOCALE_DEFINITIONS[language].dir;

/** Each language by its own name, for the switch. */
export const LANGUAGE_NAMES: Words = { en: 'English', ar: 'العربية' };

/**
 * The visitor's choice. Not sensitive, and read by the browser too, so it is set there.
 * next.config.ts also reads it: it sends people to the Arabic homepage.
 */
export const LANGUAGE_COOKIE = 'everlune-language';
export const LANGUAGE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/**
 * The language of someone who has not chosen: the first one their browser asks for that we speak.
 * `fr, ar;q=0.8, en;q=0.5` → Arabic.
 */
export const preferredLanguage = (acceptLanguage: string | null | undefined): Language =>
  (acceptLanguage ?? '')
    .split(',')
    .map((part, order) => {
      const [tag = '', ...options] = part.trim().toLowerCase().split(';');
      const quality = options.map((option) => /^\s*q=([\d.]+)\s*$/.exec(option)?.[1]).find(Boolean);
      return { tag: tag.split('-')[0], quality: quality ? Number(quality) : 1, order };
    })
    .filter(({ quality }) => quality > 0)
    .sort((a, b) => b.quality - a.quality || a.order - b.order)
    .map(({ tag }) => tag)
    .find(isLanguage) ?? DEFAULT_LANGUAGE;

/** Pages with an address per language: the homepage and the examples. */
const SHOWCASE_PATH = /^\/(?:showcase\/[^/]+\/?)?(?:[?#].*)?$/;

/**
 * The address of a page in a language: `/` and `/ar`, `/showcase/floral` and `/ar/showcase/floral`.
 * Every other page has one address, and follows the cookie.
 */
export const localHref = (href: string, language: Language): string => {
  const plain = href.replace(/^\/ar(?=[/?#]|$)/, '') || '/';
  const path = plain.startsWith('/') ? plain : `/${plain}`;
  if (!SHOWCASE_PATH.test(path)) return href;
  if (language === 'en') return path;
  return `/ar${path.replace(/^\/(?=[?#]|$)/, '')}`;
};

/** Long dates, such as "3 May 2027" and "3 مايو 2027". The site writes its numbers 0–9. */
export const dateFormat = (language: Language, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(language === 'ar' ? 'ar-EG-u-nu-latn' : 'en-GB', options);

/** How Arabic says one noun: alone, in a pair, and after the numbers 3–10, 11–99 and the rest. */
export interface ArabicForms {
  readonly one: string;
  readonly two: string;
  readonly few: string;
  readonly many: string;
  readonly other: string;
}

/**
 * The Arabic for a number of things, which changes with the number:
 * one (ضيف واحد), two (ضيفان), 3 to 10 (3 ضيوف), 11 to 99 (11 ضيفًا) and the rest (100 ضيف).
 */
export const arabicCount = (count: number, forms: ArabicForms): string => {
  const rule = new Intl.PluralRules('ar').select(count);
  if (rule === 'one') return forms.one;
  if (rule === 'two') return forms.two;
  if (rule === 'few') return `${String(count)} ${forms.few}`;
  if (rule === 'many') return `${String(count)} ${forms.many}`;
  return `${String(count)} ${forms.other}`;
};

/** The noun alone, for a number shown by itself above or beside it. */
export const arabicNoun = (count: number, forms: ArabicForms): string => {
  const rule = new Intl.PluralRules('ar').select(count);
  return rule === 'few' || rule === 'many' ? forms[rule] : forms.other;
};

/**
 * The direction to show a typed text in: that of its first letter, or `fallback`'s while there is
 * none (an empty field, a year).
 */
export const textDirection = (text: string, fallback: Language): 'ltr' | 'rtl' => {
  const letter = /\p{L}/u.exec(text)?.[0];
  if (!letter) return directionOf(fallback);
  return /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(letter) ? 'rtl' : 'ltr';
};
