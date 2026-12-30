/** The calendar date (`YYYY-MM-DD`) of a moment in a time zone; UTC when the zone is unknown. */
export const dateIn = (timeZone: string, moment: number): string => {
  const options = { year: 'numeric', month: '2-digit', day: '2-digit' } as const;
  let format: Intl.DateTimeFormat;
  try {
    format = new Intl.DateTimeFormat('en-US', { ...options, timeZone });
  } catch {
    format = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
  }
  const parts = format.formatToParts(moment);
  const part = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${part('year')}-${part('month')}-${part('day')}`;
};

/** Today at the venue, whatever the couple's own time zone is. */
export const todayIn = (timeZone: string): string => dateIn(timeZone, Date.now());
