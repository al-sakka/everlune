import { intlLocaleTag, type Locale, type Numerals } from './locales';

/**
 * Locale-aware formatting of invitation dates and times.
 *
 * Event dates/times are wall-clock values at the venue, so they are formatted in UTC from
 * UTC-constructed instants. That makes output independent of the server's and guest's
 * time zones — an invitation printed in Dubai and opened in London shows the same date.
 */

export interface DateParts {
  readonly weekday: string;
  readonly day: string;
  readonly month: string;
  readonly year: string;
}

export interface Formatters {
  readonly intlLocale: string;
  /** "Saturday, June 12, 2027" / "السبت، ١٢ يونيو ٢٠٢٧" */
  dateLong(isoDate: string): string;
  /** "June 12, 2027" */
  dateMedium(isoDate: string): string;
  /** Individually formatted components, for display layouts that split the date. */
  dateParts(isoDate: string): DateParts;
  /** "4:30 PM" / "٤:٣٠ م" */
  time(timeOfDay: string): string;
  number(value: number): string;
}

const cache = new Map<string, Formatters>();

const utcDate = (isoDate: string): Date => {
  const [y, m, d] = isoDate.split('-').map(Number) as [number, number, number];
  // Midday avoids any possibility of edge effects around midnight.
  return new Date(Date.UTC(y, m - 1, d, 12));
};

const utcTime = (timeOfDay: string): Date => {
  const [h, m] = timeOfDay.split(':').map(Number) as [number, number];
  return new Date(Date.UTC(2000, 0, 1, h, m));
};

export const getFormatters = (locale: Locale, numerals: Numerals): Formatters => {
  const tag = intlLocaleTag(locale, numerals);
  const cached = cache.get(tag);
  if (cached) return cached;

  const base = { timeZone: 'UTC' } as const;
  const long = new Intl.DateTimeFormat(tag, {
    ...base,
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const medium = new Intl.DateTimeFormat(tag, {
    ...base,
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const weekday = new Intl.DateTimeFormat(tag, { ...base, weekday: 'long' });
  const day = new Intl.DateTimeFormat(tag, { ...base, day: 'numeric' });
  const month = new Intl.DateTimeFormat(tag, { ...base, month: 'long' });
  const year = new Intl.DateTimeFormat(tag, { ...base, year: 'numeric' });
  const time = new Intl.DateTimeFormat(tag, { ...base, hour: 'numeric', minute: '2-digit' });
  const number = new Intl.NumberFormat(tag);

  const formatters: Formatters = {
    intlLocale: tag,
    dateLong: (iso) => long.format(utcDate(iso)),
    dateMedium: (iso) => medium.format(utcDate(iso)),
    dateParts: (iso) => {
      const date = utcDate(iso);
      return {
        weekday: weekday.format(date),
        day: day.format(date),
        month: month.format(date),
        year: year.format(date),
      };
    },
    time: (t) => time.format(utcTime(t)),
    number: (value) => number.format(value),
  };
  cache.set(tag, formatters);
  return formatters;
};
