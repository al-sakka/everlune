import { describe, expect, it } from 'vitest';
import {
  ENGINE_MESSAGES,
  getFormatters,
  intlLocaleTag,
  MESSAGE_KEYS,
  MessageError,
  placeholdersOf,
  translate,
  translateParts,
  wallClockToEpochMs,
} from '../src/index';

describe('formatters', () => {
  it('formats English dates independently of the host time zone', () => {
    const f = getFormatters('en', 'native');
    expect(f.dateLong('2027-06-12')).toBe('Saturday, June 12, 2027');
    expect(f.dateMedium('2027-01-01')).toBe('January 1, 2027');
    expect(f.time('18:30')).toBe('6:30 PM');
    expect(f.time('00:05')).toBe('12:05 AM');
  });

  it('formats Arabic with Arabic-Indic digits and the Gregorian calendar', () => {
    const f = getFormatters('ar', 'native');
    const date = f.dateLong('2027-06-12');
    expect(date).toContain('٢٠٢٧');
    expect(date).toContain('يونيو');
    expect(date).toContain('السبت');
    expect(f.time('18:30')).toMatch(/٦:٣٠/);
    expect(f.dateParts('2027-06-12')).toEqual({
      weekday: 'السبت',
      day: '١٢',
      month: 'يونيو',
      year: '٢٠٢٧',
    });
  });

  it('supports Latin numerals for Arabic', () => {
    const f = getFormatters('ar', 'latin');
    expect(f.dateMedium('2027-06-12')).toMatch(/12 يونيو 2027/);
    expect(f.number(1234)).toBe('1,234');
    expect(intlLocaleTag('ar', 'latin')).toBe('ar-u-ca-gregory-nu-latn');
  });

  it('caches formatter instances per locale tag', () => {
    expect(getFormatters('en', 'native')).toBe(getFormatters('en', 'native'));
  });
});

describe('translate', () => {
  const catalog = { ...ENGINE_MESSAGES.en, 'template.kicker': 'Hi {name}!' };

  it('interpolates values', () => {
    expect(translate(catalog, 'couple.names', { partner1: 'Layla', partner2: 'Omar' })).toBe(
      'Layla & Omar',
    );
  });

  it('returns parts so adapters can isolate values', () => {
    expect(translateParts(catalog, 'template.kicker', { name: 'ليلى' })).toEqual([
      { kind: 'text', text: 'Hi ' },
      { kind: 'value', name: 'name', text: 'ليلى' },
      { kind: 'text', text: '!' },
    ]);
  });

  it('throws on missing keys and values (programmer errors)', () => {
    expect(() => translate(catalog, 'template.nope')).toThrow(MessageError);
    expect(() => translate(catalog, 'couple.names', { partner1: 'A' })).toThrow(
      /requires value "partner2"/,
    );
  });

  it('keeps the Arabic catalog complete and placeholder-compatible', () => {
    for (const key of MESSAGE_KEYS) {
      expect(ENGINE_MESSAGES.ar[key], key).toBeTruthy();
      expect(placeholdersOf(ENGINE_MESSAGES.ar[key]).sort(), key).toEqual(
        placeholdersOf(ENGINE_MESSAGES.en[key]).sort(),
      );
    }
  });
});

describe('wallClockToEpochMs', () => {
  it('converts fixed-offset zones', () => {
    expect(wallClockToEpochMs('2027-06-12', '18:30', 'Asia/Dubai')).toBe(
      Date.UTC(2027, 5, 12, 14, 30),
    );
    expect(wallClockToEpochMs('2027-06-12', '18:30', 'UTC')).toBe(Date.UTC(2027, 5, 12, 18, 30));
  });

  it('handles daylight saving time', () => {
    expect(wallClockToEpochMs('2027-07-01', '12:00', 'Europe/London')).toBe(
      Date.UTC(2027, 6, 1, 11),
    );
    expect(wallClockToEpochMs('2027-01-15', '12:00', 'Europe/London')).toBe(
      Date.UTC(2027, 0, 15, 12),
    );
    expect(wallClockToEpochMs('2027-07-01', '12:00', 'America/New_York')).toBe(
      Date.UTC(2027, 6, 1, 16),
    );
  });

  it('shifts non-existent times in a spring-forward gap', () => {
    // 2027-03-14 02:30 does not exist in New York; it behaves like 03:30 EDT.
    expect(wallClockToEpochMs('2027-03-14', '02:30', 'America/New_York')).toBe(
      Date.UTC(2027, 2, 14, 7, 30),
    );
  });

  it('handles zones east of UTC across midnight', () => {
    expect(wallClockToEpochMs('2027-06-12', '02:00', 'Asia/Tokyo')).toBe(Date.UTC(2027, 5, 11, 17));
  });
});

describe('wallClockToEpochMs ambiguity', () => {
  it('resolves fall-back overlaps to the earlier instant', () => {
    // 2027-11-07 01:30 happens twice in New York; the first is 01:30 EDT (05:30Z).
    expect(wallClockToEpochMs('2027-11-07', '01:30', 'America/New_York')).toBe(
      Date.UTC(2027, 10, 7, 5, 30),
    );
  });
});
