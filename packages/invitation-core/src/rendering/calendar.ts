import { translate } from '../localization/translate';
import type { RenderContext } from '../models/render-context';

/**
 * RFC 5545 iCalendar export for the wedding event. Deterministic: DTSTAMP is derived from
 * the event itself rather than the current time, so identical input yields identical bytes.
 */

const escapeText = (value: string): string =>
  value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

const utcStamp = (epochMs: number): string =>
  new Date(epochMs)
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');

const utf8Length = (codePoint: number): number =>
  codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;

/** Folds a content line at 75 octets without splitting multi-byte characters. */
const fold = (line: string): string => {
  const chunks: string[] = [];
  let current = '';
  let octets = 0;
  for (const char of line) {
    const size = utf8Length(char.codePointAt(0) ?? 0);
    const limit = chunks.length === 0 ? 75 : 74; // continuation lines start with a space
    if (octets + size > limit) {
      chunks.push(current);
      current = '';
      octets = 0;
    }
    current += char;
    octets += size;
  }
  chunks.push(current);
  return chunks.join('\r\n ');
};

export interface CalendarOptions {
  /** Public invitation URL added to the event description. */
  readonly url?: string;
  /** Domain used to build a globally unique UID. */
  readonly uidDomain?: string;
}

export const buildCalendarFile = (
  context: RenderContext,
  options: CalendarOptions = {},
): string => {
  const { event, couple, messages } = context;
  const names = translate(messages, 'couple.names', {
    partner1: couple.partner1.name,
    partner2: couple.partner2.name,
  });
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Everlune//Invitation Engine//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${context.invitationId}@${options.uidDomain ?? 'everlune.invalid'}`,
    `DTSTAMP:${utcStamp(event.startsAt)}`,
    `DTSTART:${utcStamp(event.startsAt)}`,
    ...(event.endsAt === undefined ? [] : [`DTEND:${utcStamp(event.endsAt)}`]),
    `SUMMARY:${escapeText(translate(messages, 'calendar.title', { names }))}`,
    `LOCATION:${escapeText(`${event.venue.name}, ${event.venue.address}`)}`,
    ...(options.url === undefined
      ? []
      : [`URL:${options.url}`, `DESCRIPTION:${escapeText(options.url)}`]),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return `${lines.map(fold).join('\r\n')}\r\n`;
};
