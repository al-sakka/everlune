#!/usr/bin/env node
/**
 * Referral codes, stored in the Cloudflare D1 database (table `referral_codes`).
 *
 * Usage (from the repository root):
 *   pnpm referrals list
 *   pnpm referrals add <CODE> <PERCENT> "<Name>" [--uses <number>] [--email <email>] [--phone <phone>]
 *   pnpm referrals remove <CODE>
 *
 *   e.g. pnpm referrals add NOUR10 10 "Nour Events" --email nour@example.com --phone "+20 100 000 0000"
 *
 * Codes are 3–32 letters, digits and dashes, stored in capitals (customers can type any case).
 * PERCENT is 1–100; 100 makes the invitation free (no payment at all).
 * --uses is how many orders may use the code; each paid (or free) order takes one, and at 0 the code
 * stops working. Without it there is no limit.
 * `list` also shows how many paid orders each code has brought in.
 *
 * Add --local to work on the local database (apps/web/.data, used by `next start` and tests)
 * instead of the cloud. Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from the environment
 * or apps/web/.env.local (the token needs D1: Edit).
 */
import { openDatabase } from './lib/database.mjs';

const USAGE = `Usage:
  pnpm referrals list
  pnpm referrals add <CODE> <PERCENT> "<Name>" [--uses <number>] [--email <email>] [--phone <phone>]
  pnpm referrals remove <CODE>
Add --local to use the local database instead of the cloud.`;

const fail = (message) => {
  console.error(message);
  process.exit(1);
};

// ------------------------------------------------------------------------------ arguments
const args = process.argv.slice(2);
const flags = {};
const positional = [];
for (let i = 0; i < args.length; i += 1) {
  const arg = args[i];
  if (arg === '--local') flags.local = true;
  else if (arg === '--email' || arg === '--phone' || arg === '--uses') {
    const value = args[i + 1];
    if (value === undefined) fail(`${arg} needs a value.\n\n${USAGE}`);
    flags[arg.slice(2)] = value.trim();
    i += 1;
  } else if (arg === '--help' || arg === '-h') {
    console.log(USAGE);
    process.exit(0);
  } else positional.push(arg);
}
const [command, ...rest] = positional;

// ------------------------------------------------------------------------------- database
const { query, where } = await openDatabase({ local: flags.local }).catch((error) =>
  fail(error.message),
);

// -------------------------------------------------------------------------------- helpers
const normalizeCode = (value = '') => {
  const code = value.trim().toUpperCase();
  return /^[A-Z0-9][A-Z0-9-]{1,30}[A-Z0-9]$/.test(code) ? code : null;
};

const existing = async (code) =>
  (await query('SELECT code FROM referral_codes WHERE code = ?', [code])).length > 0;

// ------------------------------------------------------------------------------- commands
try {
  if (command === 'list') {
    const rows = await query(
      `SELECT r.code, r.discount_percent, r.name, r.email, r.phone, r.uses_left, r.created_at,
         (SELECT COUNT(*) FROM orders o WHERE o.referral_code = r.code AND o.status = 'paid') AS paid
       FROM referral_codes r ORDER BY r.created_at DESC`,
    );
    if (rows.length === 0) {
      console.log(`No referral codes in ${where} yet.`);
    } else {
      console.table(
        rows.map((row) => ({
          code: row.code,
          discount: `${String(row.discount_percent)}%`,
          name: row.name,
          email: row.email ?? '',
          phone: row.phone ?? '',
          'paid orders': row.paid,
          'uses left': row.uses_left ?? 'no limit',
          added: new Date(row.created_at).toISOString().slice(0, 10),
        })),
      );
      console.log(`${String(rows.length)} code(s) in ${where}.`);
    }
  } else if (command === 'add') {
    const [rawCode, rawPercent, ...nameWords] = rest;
    const code = normalizeCode(rawCode);
    const percent = Number(rawPercent);
    const name = nameWords.join(' ').trim();
    if (!code) fail(`The code must be 3–32 letters, digits or dashes.\n\n${USAGE}`);
    if (!Number.isInteger(percent) || percent < 1 || percent > 100) {
      fail(`The discount must be a whole number from 1 to 100.\n\n${USAGE}`);
    }
    if (!name) fail(`Give the name of the person or business the code belongs to.\n\n${USAGE}`);
    if (flags.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(flags.email)) {
      fail('That email address does not look right.');
    }
    if (flags.phone && !/^\+?[0-9 ()-]{6,24}$/.test(flags.phone)) {
      fail('That phone number does not look right (digits, spaces, dashes and an optional +).');
    }
    const uses = flags.uses === undefined ? null : Number(flags.uses);
    if (uses !== null && (!Number.isSafeInteger(uses) || uses < 1)) {
      fail('--uses must be a whole number, 1 or more. Leave it out for no limit.');
    }
    if (await existing(code)) {
      fail(`${code} already exists. Remove it first to change it: pnpm referrals remove ${code}`);
    }
    await query(
      `INSERT INTO referral_codes (code, discount_percent, name, email, phone, uses_left, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        code,
        percent,
        name.slice(0, 120),
        flags.email || null,
        flags.phone || null,
        uses,
        Date.now(),
      ],
    );
    const limit = uses === null ? 'no limit' : `${String(uses)} use(s)`;
    console.log(`Added ${code} to ${where}: ${String(percent)}% off, ${limit}, for ${name}.`);
  } else if (command === 'remove') {
    const code = normalizeCode(rest[0]);
    if (!code) fail(`Which code?\n\n${USAGE}`);
    if (!(await existing(code))) fail(`${code} does not exist in ${where}.`);
    await query('DELETE FROM referral_codes WHERE code = ?', [code]);
    console.log(`Removed ${code} from ${where}. Orders that already used it keep their discount.`);
  } else {
    console.log(USAGE);
    process.exit(command ? 1 : 0);
  }
} catch (error) {
  fail(`Failed: ${error instanceof Error ? error.message : String(error)}`);
}
