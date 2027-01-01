import { describe, expect, it } from 'vitest';
import { arabicCount, dateFormat, localHref, preferredLanguage, textDirection } from './language';
import { money } from './money';

describe('the language of a visit', () => {
  it('follows the first language we speak in the browser’s list', () => {
    expect(preferredLanguage('ar-EG,ar;q=0.9,en;q=0.8')).toBe('ar');
    expect(preferredLanguage('en-GB,en;q=0.9,ar;q=0.8')).toBe('en');
    expect(preferredLanguage('fr-FR,fr;q=0.9,ar;q=0.8,en;q=0.7')).toBe('ar');
    expect(preferredLanguage('fr-FR')).toBe('en');
    expect(preferredLanguage(null)).toBe('en');
  });

  it('gives the pages everyone can find an address in each language', () => {
    expect(localHref('/', 'ar')).toBe('/ar');
    expect(localHref('/?ref=NOUR#pricing', 'ar')).toBe('/ar?ref=NOUR#pricing');
    expect(localHref('/#pricing', 'ar')).toBe('/ar#pricing');
    expect(localHref('/ar', 'en')).toBe('/');
    expect(localHref('/ar/showcase/floral', 'en')).toBe('/showcase/floral');
    expect(localHref('/showcase/floral?mood=dark', 'ar')).toBe('/ar/showcase/floral?mood=dark');
    // One address: the cookie decides.
    expect(localHref('/checkout', 'ar')).toBe('/checkout');
  });
});

describe('writing in Arabic', () => {
  const guests = {
    one: 'ضيف واحد',
    two: 'ضيفان',
    few: 'ضيوف',
    many: 'ضيفًا',
    other: 'ضيف',
  };

  it('counts as Arabic does', () => {
    expect([1, 2, 3, 11, 100].map((count) => arabicCount(count, guests))).toEqual([
      'ضيف واحد',
      'ضيفان',
      '3 ضيوف',
      '11 ضيفًا',
      '100 ضيف',
    ]);
  });

  it('writes dates and prices', () => {
    const day = new Date('2027-05-03T00:00:00Z');
    expect(dateFormat('ar', { dateStyle: 'long', timeZone: 'UTC' }).format(day)).toBe(
      '3 مايو 2027',
    );
    expect(money(19900, 'EGP', 'ar')).toBe('199 ج.م');
    expect(money(17910, 'EGP', 'en')).toBe('179.10 EGP');
  });

  it('lays a text out by its own letters, whatever the page speaks', () => {
    expect(textDirection('Layla', 'ar')).toBe('ltr');
    expect(textDirection('2019 ليلى', 'en')).toBe('rtl');
    expect(textDirection('', 'ar')).toBe('rtl');
    expect(textDirection('2019', 'en')).toBe('ltr');
  });
});
