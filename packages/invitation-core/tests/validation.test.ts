import { describe, expect, it } from 'vitest';
import { hexColor, mediaSource, validateInvitation } from '../src/index';
import { testInvitation } from './helpers';

const issuesOf = (input: unknown) => {
  const result = validateInvitation(input);
  if (result.ok) throw new Error('expected validation to fail');
  expect(result.error.code).toBe('INVALID_INVITATION');
  return result.error.issues;
};

describe('validateInvitation', () => {
  it('accepts a valid invitation and applies defaults', () => {
    const result = validateInvitation(testInvitation());
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const { value } = result;
    expect(value.settings).toEqual({ motion: 'full', numerals: 'native', credit: true });
    expect(value.theme).toEqual({ tokens: {} });
    const countdown = value.sections.find((s) => s.type === 'countdown');
    expect(countdown).toEqual({
      type: 'countdown',
      visible: true,
      data: {},
      options: { showSeconds: false },
    });
  });

  it('normalises text (trim, NFC, CRLF)', () => {
    const result = validateInvitation(
      testInvitation({
        couple: {
          partner1: { fullName: '  Lay\u0301la  ' },
          partner2: { fullName: 'Omar' },
        },
      }),
    );
    expect(result.ok && result.value.couple.partner1.fullName).toBe('Laýla');
  });

  it('rejects impossible calendar dates and malformed times', () => {
    const issues = issuesOf(
      testInvitation({
        event: {
          date: '2027-02-30',
          startTime: '24:00',
          timeZone: 'Asia/Dubai',
          venue: { name: 'V', address: 'A' },
        },
      }),
    );
    expect(issues.map((i) => i.path)).toEqual(
      expect.arrayContaining(['event.date', 'event.startTime']),
    );
  });

  it('rejects unknown time zones', () => {
    const issues = issuesOf(
      testInvitation({
        event: {
          date: '2027-06-12',
          startTime: '18:00',
          timeZone: 'Mars/Olympus',
          venue: { name: 'V', address: 'A' },
        },
      }),
    );
    expect(issues[0]?.path).toBe('event.timeZone');
  });

  it('rejects unknown properties (strict objects)', () => {
    const issues = issuesOf({ ...testInvitation(), injected: '<script>' });
    expect(issues[0]?.message).toMatch(/Unrecognized key/i);
  });

  it('rejects control and bidi-override characters in text', () => {
    for (const fullName of ['Layla\u0000', 'Layla\u202Edahah', 'Line\nBreak']) {
      const issues = issuesOf(
        testInvitation({ couple: { partner1: { fullName }, partner2: { fullName: 'Omar' } } }),
      );
      expect(issues[0]?.path).toBe('couple.partner1.fullName');
    }
  });

  it('allows RLM/LRM marks used in Arabic typography', () => {
    const result = validateInvitation(
      testInvitation({
        couple: { partner1: { fullName: 'ليلى\u200F' }, partner2: { fullName: 'Omar' } },
      }),
    );
    expect(result.ok).toBe(true);
  });

  it('rejects unsafe URLs for links', () => {
    for (const url of [
      'javascript:alert(1)',
      'http://example.com',
      'https://user:pass@example.com',
      'data:text/html,hi',
    ]) {
      const issues = issuesOf(
        testInvitation({ sections: [{ type: 'rsvp', data: { action: { kind: 'link', url } } }] }),
      );
      expect(issues[0]?.path).toBe('sections.0.data.action.url');
    }
  });

  it('rejects duplicate section types', () => {
    const issues = issuesOf(
      testInvitation({ sections: [{ type: 'countdown' }, { type: 'countdown' }] }),
    );
    expect(issues[0]).toMatchObject({ path: 'sections.1.type' });
  });

  it('rejects galleries without images and images without dimensions', () => {
    expect(
      issuesOf(testInvitation({ sections: [{ type: 'gallery', data: { images: [] } }] }))[0]?.path,
    ).toBe('sections.0.data.images');
    const issues = issuesOf(
      testInvitation({
        sections: [{ type: 'gallery', data: { images: [{ src: '/a.jpg', alt: 'A' } as never] } }],
      }),
    );
    expect(issues.map((i) => i.path)).toEqual([
      'sections.0.data.images.0.width',
      'sections.0.data.images.0.height',
    ]);
  });

  it('requires an end time different from the start time', () => {
    const issues = issuesOf(
      testInvitation({
        event: {
          date: '2027-06-12',
          startTime: '18:00',
          endTime: '18:00',
          timeZone: 'UTC',
          venue: { name: 'V', address: 'A' },
        },
      }),
    );
    expect(issues[0]?.path).toBe('event.endTime');
  });

  it('rejects unsupported locales and schema versions', () => {
    expect(issuesOf(testInvitation({ locale: 'fr' as never }))[0]?.path).toBe('locale');
    expect(issuesOf(testInvitation({ schemaVersion: 2 as never }))[0]?.path).toBe('schemaVersion');
  });

  it('surfaces a readable summary without throwing', () => {
    const result = validateInvitation(null);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error.message).toMatch(/failed validation/);
  });
});

describe('primitive schemas', () => {
  it('validates media sources', () => {
    const valid = ['/samples/a.jpg', '/a/b-c_d.webp', 'https://cdn.example.com/x.jpg'];
    const invalid = [
      '//evil.com/a.jpg',
      '/../etc/passwd',
      '/a/../b.jpg',
      'http://x.com/a.jpg',
      'javascript:x',
      '/a b.jpg',
      '/',
    ];
    for (const src of valid) expect(mediaSource.safeParse(src).success, src).toBe(true);
    for (const src of invalid) expect(mediaSource.safeParse(src).success, src).toBe(false);
  });

  it('normalises hex colors and rejects anything else', () => {
    expect(hexColor.parse('#ABC')).toBe('#aabbcc');
    expect(hexColor.parse('#A1B2C3')).toBe('#a1b2c3');
    for (const value of ['red', '#abcd', 'rgb(0,0,0)', '#fff;background:url(x)', '#12345g']) {
      expect(hexColor.safeParse(value).success, value).toBe(false);
    }
  });
});
