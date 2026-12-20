/** Pure countdown arithmetic, kept separate from the component for unit testing. */

export interface Remaining {
  readonly days: number;
  readonly hours: number;
  readonly minutes: number;
  readonly seconds: number;
}

export type CountdownPhase = 'upcoming' | 'today' | 'passed';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export const remainingTime = (targetMs: number, nowMs: number): Remaining => {
  const diff = Math.max(0, targetMs - nowMs);
  return {
    days: Math.floor(diff / DAY),
    hours: Math.floor((diff % DAY) / HOUR),
    minutes: Math.floor((diff % HOUR) / MINUTE),
    seconds: Math.floor((diff % MINUTE) / SECOND),
  };
};

/** "today" lasts for 12 hours after the start, covering the celebration itself. */
export const countdownPhase = (targetMs: number, nowMs: number): CountdownPhase =>
  nowMs < targetMs ? 'upcoming' : nowMs < targetMs + 12 * HOUR ? 'today' : 'passed';

/**
 * Milliseconds until the displayed value next changes. Aligning ticks to unit boundaries
 * means a minute-resolution countdown wakes the CPU once a minute, not once a second.
 */
export const nextTickDelay = (targetMs: number, nowMs: number, showSeconds: boolean): number => {
  const unit = showSeconds ? SECOND : MINUTE;
  const diff = targetMs - nowMs;
  if (diff <= 0) return 0;
  const untilBoundary = diff % unit;
  return untilBoundary === 0 ? unit : untilBoundary;
};
