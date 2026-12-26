/**
 * The app's database for the command-line scripts: Cloudflare D1, or the local one
 * (apps/web/.data) with `local`. Reads CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN from the
 * environment or apps/web/.env.local (the token needs D1: Edit).
 */
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = fileURLToPath(new URL('../../apps/web', import.meta.url));
const envFile = join(web, '.env.local');
if (existsSync(envFile)) process.loadEnvFile(envFile);

/** `query` runs one SQL statement and returns its rows; `where` names the database. */
export const openDatabase = async ({ local }) => {
  if (local) {
    const { DatabaseSync } = await import('node:sqlite');
    const file = resolve(web, process.env.EVERLUNE_DATA_DIR ?? '.data', 'everlune.sqlite');
    if (!existsSync(file))
      throw new Error(`No local database at ${file}. Start the app once to create it.`);
    const db = new DatabaseSync(file);
    // The local server may be writing at the same moment: wait for it.
    db.exec('PRAGMA busy_timeout = 5000');
    const query = async (sql, params = []) => {
      const statement = db.prepare(sql);
      return /^\s*select/i.test(sql) ? statement.all(...params) : (statement.run(...params), []);
    };
    return { query, where: 'the local database' };
  }
  const account = process.env.CLOUDFLARE_ACCOUNT_ID;
  const token = process.env.CLOUDFLARE_API_TOKEN;
  if (!account || !token) {
    throw new Error('Set CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN (apps/web/.env.local).');
  }
  // The database the app uses, from wrangler.jsonc.
  const wrangler = readFileSync(join(web, 'wrangler.jsonc'), 'utf8');
  const databaseId = /"database_id"\s*:\s*"([0-9a-f-]{36})"/.exec(wrangler)?.[1];
  if (!databaseId) throw new Error('No D1 database_id in apps/web/wrangler.jsonc.');
  const query = async (sql, params = []) => {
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
  return { query, where: 'the cloud database (Cloudflare D1)' };
};
