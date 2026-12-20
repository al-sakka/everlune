/**
 * Time-zone arithmetic using only the built-in Intl API (no tz database dependency).
 */

const offsetFormatterCache = new Map<string, Intl.DateTimeFormat>();

const offsetFormatter = (timeZone: string): Intl.DateTimeFormat => {
  let formatter = offsetFormatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    offsetFormatterCache.set(timeZone, formatter);
  }
  return formatter;
};

/** Offset of `timeZone` from UTC at the given instant, in milliseconds. */
export const timeZoneOffsetMs = (epochMs: number, timeZone: string): number => {
  const parts: Record<string, number> = {};
  for (const part of offsetFormatter(timeZone).formatToParts(epochMs)) {
    if (part.type !== 'literal') parts[part.type] = Number(part.value);
  }
  const asUtc = Date.UTC(
    parts['year'] ?? 0,
    (parts['month'] ?? 1) - 1,
    parts['day'] ?? 1,
    parts['hour'] ?? 0,
    parts['minute'] ?? 0,
    parts['second'] ?? 0,
  );
  return asUtc - Math.floor(epochMs / 1000) * 1000;
};

const DAY_MS = 86_400_000;

/**
 * Converts a wall-clock date and time at a venue into an absolute instant, using the same
 * disambiguation as Temporal's `"compatible"` mode:
 * - ambiguous times (DST fall-back overlap) resolve to the earlier instant;
 * - non-existent times (DST spring-forward gap) shift forward by the gap length.
 * Assumes at most one offset transition within ±24h, which holds for every IANA zone.
 */
export const wallClockToEpochMs = (isoDate: string, time: string, timeZone: string): number => {
  const [y, mo, d] = isoDate.split('-').map(Number) as [number, number, number];
  const [h, mi] = time.split(':').map(Number) as [number, number];
  const naiveUtc = Date.UTC(y, mo - 1, d, h, mi);
  const offsetBefore = timeZoneOffsetMs(naiveUtc - DAY_MS, timeZone);
  const offsetAfter = timeZoneOffsetMs(naiveUtc + DAY_MS, timeZone);
  const candidates = [naiveUtc - offsetBefore, naiveUtc - offsetAfter].filter(
    (instant) => instant + timeZoneOffsetMs(instant, timeZone) === naiveUtc,
  );
  if (candidates.length > 0) return Math.min(...candidates);
  // Gap: interpret with the pre-transition offset, which lands after the transition.
  return naiveUtc - offsetBefore;
};
