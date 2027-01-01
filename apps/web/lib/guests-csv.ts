import { dateFormat, type Language } from './language';
import type { RsvpRecord } from './server/rsvps';

/** Spreadsheet apps run cells that start with these as formulas: such cells are quoted as text. */
const FORMULA_START = /^[=+\-@\t\r]/;

const cell = (value: string | number): string => {
  const text = String(value);
  const safe = FORMULA_START.test(text) ? `'${text}` : text;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

const COPY = {
  en: { heads: 'Name,Reply,People,Phone,Note,Replied', coming: 'Coming', declined: 'Not coming' },
  ar: {
    heads: 'الاسم,الرد,العدد,رقم الهاتف,الملاحظة,وقت الرد',
    coming: 'سيحضر',
    declined: 'اعتذر',
  },
} as const;

/**
 * The guest list as CSV for Excel, Numbers or Google Sheets: UTF-8 with a byte-order mark so
 * Arabic names open correctly, one row per reply, coming guests first, in the
 * language the couple reads the site in.
 */
export const guestsCsv = (
  replies: readonly RsvpRecord[],
  timeZone: string,
  language: Language,
): string => {
  const copy = COPY[language];
  const options = { dateStyle: 'medium', timeStyle: 'short' } as const;
  let when: Intl.DateTimeFormat;
  try {
    when = dateFormat(language, { ...options, timeZone });
  } catch {
    when = dateFormat(language, { ...options, timeZone: 'UTC' });
  }
  const rows = [...replies]
    .sort((a, b) => Number(b.attending) - Number(a.attending) || a.name.localeCompare(b.name))
    .map((reply) =>
      [
        reply.name,
        reply.attending ? copy.coming : copy.declined,
        reply.attending ? reply.guests : 0,
        reply.phone ?? '',
        reply.note ?? '',
        when.format(reply.updatedAt),
      ]
        .map(cell)
        .join(','),
    );
  return `\uFEFF${[copy.heads, ...rows].join('\r\n')}\r\n`;
};
