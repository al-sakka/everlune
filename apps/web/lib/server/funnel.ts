import { FUNNEL_STEPS } from '../attribution';
import { allow } from './auth';
import { sha256 } from './crypto';
import type { SqlDatabase } from './platform/types';

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;
const STEPS_PER_HOUR = 60;

/**
 * Counts one step towards an order, per day and source. Nothing about the visitor is stored; the
 * rate limit keeps a hash of their address, and every rate limit is forgotten after two days
 * (the longest window is one).
 */
export const recordStep = async (
  db: SqlDatabase,
  {
    step,
    source,
    address,
    now,
  }: { step: unknown; source: string | undefined; address: string; now: number },
): Promise<void> => {
  const known = FUNNEL_STEPS.find((name) => name === step);
  if (!known) return;
  const day = new Date(now).toISOString().slice(0, 10);
  const visitor = await sha256(`${day}:${address}`);
  if (!(await allow(db, `track:${visitor}`, STEPS_PER_HOUR, HOUR, now))) return;
  await db.batch([
    db
      .prepare(
        `INSERT INTO funnel (day, source, step) VALUES (?, ?, ?)
         ON CONFLICT (day, source, step) DO UPDATE SET count = count + 1`,
      )
      .bind(day, source ?? 'direct', known),
    db.prepare('DELETE FROM rate_limits WHERE window_start < ?').bind(now - 2 * DAY),
  ]);
};
