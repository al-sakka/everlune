#!/usr/bin/env node
/**
 * Referral codes, stored in the Cloudflare D1 database (table `referral_codes`).
 *
 * Usage (from the repository root):
 *   pnpm referrals list
 *   pnpm referrals add <CODE> <PERCENT> "<Name>" [--email <email>] [--phone <phone>]
 *   pnpm referrals remove <CODE>
 *
 *   e.g. pnpm referrals add NOUR10 10 "Nour Events" --email nour@example.com --phone "+20 100 000 0000"
 *
 * Codes are 3–32 letters, digits and dashes, stored in capitals (customers can type any case).
 * PERCENT is 1–100; 100 makes the invitation free (no payment at all).
 * `list` also shows how many paid orders each code has brought in.
 *
 * Add --local to work on the local database (apps/web/.data, used by `next start` and tests)
 * instead of the cloud. Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from the environment
 * or apps/web/.env.local (the token needs D1: Edit).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const web = join(root, 'apps/web');
const envFile = join(web, '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

const USAGE = `Usage:
  pnpm referrals list
  pnpm referrals add <CODE> <PERCENT> "<Name>" [--email <email>] [--phone <phone>]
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
  else if (arg === '--email' || arg === '--phone') {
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
/** Runs one SQL statement and returns its rows. */
let query;
let where;

if (flags.local) {
  const { DatabaseSync } = await import('node:sqlite');
  const file = resolve(web, process.env.EVERLUNE_DATA_DIR ?? '.data', 'everlune.sqlite');
  if (!existsSync(file)) fail(`No local database at ${file}. Start the app once to create it.`);
  const db = new DatabaseSync(file);
  // The local server may be writing at the same moment: wait for it.
  db.exec('PRAGMA busy_timeout = 5000');
  query = async (sql, params = []) => {
    const statement = db.prepare(sql);
    return /^\s*select/i.test(sql) ? statement.all(...params) : (statement.run(...params), []);
  };
  where = 'the local database';
} else {
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) {
    fail('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (apps/web/.env.local).');
  }
  // The database the app uses, from wrangler.jsonc.
  const wrangler = readFileSync(join(web, 'wrangler.jsonc'), 'utf8');
  const databaseId = /"database_id"\s*:\s*"([0-9a-f-]{36})"/.exec(wrangler)?.[1];
  if (!databaseId) fail('No D1 database_id in apps/web/wrangler.jsonc.');
  query = async (sql, params = []) => {
    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/d1/database/${databaseId}/query`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ sql, params }),
      },
    );
    const body = await response.json().catch(() => ({}));
    if (!response.ok || !body.success) {
      const message = body.errors?.map((error) => error.message).join('; ') ?? response.status;
      throw new Error(String(message));
    }
    return body.result?.[0]?.results ?? [];
  };
  where = 'the cloud database (Cloudflare D1)';
}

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
      `SELECT r.code, r.discount_percent, r.name, r.email, r.phone, r.created_at,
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
    if (await existing(code)) {
      fail(`${code} already exists. Remove it first to change it: pnpm referrals remove ${code}`);
    }
    await query(
      `INSERT INTO referral_codes (code, discount_percent, name, email, phone, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [code, percent, name.slice(0, 120), flags.email || null, flags.phone || null, Date.now()],
    );
    console.log(`Added ${code} to ${where}: ${String(percent)}% off, for ${name}.`);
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
