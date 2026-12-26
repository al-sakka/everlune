#!/usr/bin/env node
/**
 * Where customers come from: each source's visits, steps, sales and revenue.
 *
 * Usage (from the repository root):
 *   pnpm stats               the last 30 days
 *   pnpm stats --days 7
 *   pnpm stats --local       the local database instead of the cloud
 *
 * A step is counted once per browser session. Links set the source: /?utm_source=tiktok,
 * /?utm_source=tiktok&utm_campaign=kids-reel, or /?ref=NOUR10 for a partner. Guests who follow an
 * invitation's link are "guest"; "direct" is everyone we know nothing about.
 */
import { openDatabase } from './lib/database.mjs';

const DAY = 24 * 60 * 60 * 1000;
const args = process.argv.slice(2);
const at = args.indexOf('--days');
const days = at === -1 ? 30 : Number(args[at + 1]);

/** Blank without steps to compare with: sales from before they were counted. */
const percent = (part, whole) =>
  whole > 0 && part <= whole ? `${((100 * part) / whole).toFixed(1)}%` : '';

try {
  if (!Number.isInteger(days) || days < 1) throw new Error('--days needs a whole number');
  const { query, where } = await openDatabase({ local: args.includes('--local') });
  // Whole UTC days, today included, for steps and sales alike.
  const from = (Math.floor(Date.now() / DAY) - days + 1) * DAY;
  const steps = await query(
    'SELECT source, step, SUM(count) AS total FROM funnel WHERE day >= ? GROUP BY source, step',
    [new Date(from).toISOString().slice(0, 10)],
  );
  const sales = await query(
    `SELECT COALESCE(source, 'direct') AS source, COUNT(*) AS paid, SUM(amount) AS revenue
     FROM orders WHERE status = 'paid' AND paid_at >= ? GROUP BY 1`,
    [from],
  );

  const sources = new Map();
  const of = (name) => {
    const empty = { visit: 0, example: 0, create: 0, checkout: 0, paid: 0, revenue: 0 };
    if (!sources.has(name)) sources.set(name, empty);
    return sources.get(name);
  };
  for (const { source, step, total } of steps) of(source)[step] = total;
  for (const { source, paid, revenue } of sales) Object.assign(of(source), { paid, revenue });

  if (sources.size === 0) {
    console.log(`Nothing counted in the last ${String(days)} day(s) in ${where}.`);
  } else {
    const rows = [...sources].sort(([, a], [, b]) => b.paid - a.paid || b.visit - a.visit);
    const total = { visit: 0, example: 0, create: 0, checkout: 0, paid: 0, revenue: 0 };
    for (const [, row] of rows) for (const key of Object.keys(total)) total[key] += row[key];
    console.table(
      [...rows, ['TOTAL', total]].map(([source, row]) => ({
        source,
        visits: row.visit,
        'watched example': row.example,
        'tapped create': row.create,
        'reached payment': row.checkout,
        paid: row.paid,
        'paid / reached payment': percent(row.paid, row.checkout),
        'revenue (EGP)': row.revenue / 100,
      })),
    );
    console.log(`Last ${String(days)} day(s), from ${where}. Free orders count as paid.`);
  }
} catch (error) {
  console.error(`Failed: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(1);
}
