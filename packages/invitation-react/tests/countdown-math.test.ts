import { describe, expect, it } from 'vitest';
import { countdownPhase, nextTickDelay, remainingTime } from '../src/index';

const t0 = Date.UTC(2027, 5, 12, 14, 30);

describe('countdown math', () => {
  it('splits the remaining time into units', () => {
    const now = t0 - (3 * 86_400_000 + 4 * 3_600_000 + 5 * 60_000 + 6_000 + 500);
    expect(remainingTime(t0, now)).toEqual({ days: 3, hours: 4, minutes: 5, seconds: 6 });
    expect(remainingTime(t0, t0 + 1)).toEqual({ days: 0, hours: 0, minutes: 0, seconds: 0 });
  });

  it('derives the phase', () => {
    expect(countdownPhase(t0, t0 - 1)).toBe('upcoming');
    expect(countdownPhase(t0, t0 + 3_600_000)).toBe('today');
    expect(countdownPhase(t0, t0 + 13 * 3_600_000)).toBe('passed');
  });

  it('aligns ticks to the displayed unit boundary', () => {
    expect(nextTickDelay(t0, t0 - 90_500, false)).toBe(30_500);
    expect(nextTickDelay(t0, t0 - 90_500, true)).toBe(500);
    expect(nextTickDelay(t0, t0 - 120_000, false)).toBe(60_000);
    expect(nextTickDelay(t0, t0 + 5, true)).toBe(0);
  });
});
