import { z } from 'zod';

/**
 * Shared primitive schemas. Every piece of user-controlled data that reaches a
 * template passes through one of these, so this file is the main security boundary
 * for text, URLs, colors and dates.
 */

// C0/C1 control characters except TAB (\u0009) and LF (\u000A).
// eslint-disable-next-line no-control-regex
const CONTROL_CHARS = /[\u0000-\u0008\u000B-\u001F\u007F-\u009F]/u;
// Explicit bidi embedding/override/isolate controls. They enable visual spoofing
// ("Trojan Source"); the renderer handles direction with <bdi>/dir="auto" instead.
// LRM/RLM/ALM marks (U+200E, U+200F, U+061C) stay allowed: Arabic authors use them legitimately.
const BIDI_CONTROLS = /[\u202A-\u202E\u2066-\u2069]/u;

interface TextOptions {
  readonly max: number;
  readonly min?: number;
  /** Allow line breaks (paragraph-style content). */
  readonly multiline?: boolean;
}

/**
 * User-provided display text. Normalised to NFC and trimmed. Rendering is always
 * escaped by the adapter; this schema additionally rejects invisible control characters.
 */
export const text = ({ max, min = 1, multiline = false }: TextOptions) =>
  z
    .string()
    .transform((value) => value.normalize('NFC').replace(/\r\n?/g, '\n').trim())
    .pipe(
      z
        .string()
        .min(min, { error: min === 1 ? 'Must not be empty' : `Must be at least ${min} characters` })
        .max(max, { error: `Must be at most ${max} characters` })
        .refine((value) => !CONTROL_CHARS.test(value), { error: 'Contains control characters' })
        .refine((value) => !BIDI_CONTROLS.test(value), {
          error: 'Contains bidirectional override characters',
        })
        .refine((value) => multiline || !value.includes('\n'), {
          error: 'Line breaks are not allowed here',
        }),
    );

export const slug = z
  .string()
  .min(1)
  .max(64)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, { error: 'Must be lowercase kebab-case (a-z, 0-9, -)' });

const isRealCalendarDate = (value: string): boolean => {
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

/** Calendar date in `YYYY-MM-DD` form, interpreted as a wall-clock date at the venue. */
export const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, { error: 'Must be a date in YYYY-MM-DD format' })
  .refine(isRealCalendarDate, { error: 'Not a valid calendar date' });

/** 24-hour wall-clock time `HH:mm`. */
export const timeOfDay = z
  .string()
  .regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/, { error: 'Must be a 24-hour time in HH:mm format' });

const isValidTimeZone = (value: string): boolean => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

/** IANA time zone identifier, e.g. `Asia/Dubai`. */
export const timeZone = z
  .string()
  .min(1)
  .max(64)
  .refine(isValidTimeZone, { error: 'Unknown IANA time zone' });

/** `#rgb` or `#rrggbb`, normalised to lowercase `#rrggbb`. Alpha is intentionally unsupported so contrast can be verified. */
export const hexColor = z
  .string()
  .regex(/^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/, { error: 'Must be a hex color like #1a2b3c' })
  .transform((value) => {
    const lower = value.toLowerCase();
    if (lower.length === 4) {
      const [, r, g, b] = lower as unknown as [string, string, string, string];
      return `#${r}${r}${g}${g}${b}${b}`;
    }
    return lower;
  });

const MAX_URL_LENGTH = 2048;

const parseUrl = (value: string): URL | undefined => {
  try {
    return new URL(value);
  } catch {
    return undefined;
  }
};

/** Absolute `https:` URL without embedded credentials. Used for every outbound link. */
export const httpsUrl = z
  .string()
  .trim()
  .max(MAX_URL_LENGTH)
  .refine(
    (value) => {
      const url = parseUrl(value);
      if (!url) return false;
      return (
        url.protocol === 'https:' &&
        url.username === '' &&
        url.password === '' &&
        url.hostname.length > 0
      );
    },
    { error: 'Must be an absolute https:// URL without credentials' },
  );

const ROOT_RELATIVE_PATH = /^\/(?!\/)[A-Za-z0-9._~\-/]*[A-Za-z0-9._~-]$/;

/**
 * Media location: either a root-relative path served by our own origin
 * (`/samples/hero.jpg`) or an absolute https URL. No `..` segments, no protocol-relative URLs.
 */
export const mediaSource = z
  .string()
  .trim()
  .max(MAX_URL_LENGTH)
  .refine(
    (value) => {
      if (value.startsWith('/')) {
        return ROOT_RELATIVE_PATH.test(value) && !value.split('/').includes('..');
      }
      return httpsUrl.safeParse(value).success;
    },
    { error: 'Must be a root-relative path (/images/a.jpg) or an https:// URL' },
  );

export const email = z.email({ error: 'Must be a valid email address' }).max(254);

/** E.164 phone number, e.g. `+971501234567`. */
export const phone = z
  .string()
  .trim()
  .regex(/^\+[1-9]\d{7,14}$/, { error: 'Must be an international number like +971501234567' });

/** `MAJOR.MINOR.PATCH` (no pre-release tags; template versions are immutable releases). */
export const semver = z.string().regex(/^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)$/, {
  error: 'Must be MAJOR.MINOR.PATCH',
});

/** Either an exact version (`1.2.0`) or a major line (`1`), used when an invitation pins a template. */
export const versionSpec = z
  .string()
  .regex(/^(?:0|[1-9]\d*)(?:\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))?$/, {
    error: 'Must be a major version (1) or an exact version (1.2.0)',
  });
