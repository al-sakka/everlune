#!/usr/bin/env node
/**
 * Published invitations whose couple allows Everlune to show them in its marketing (the editor's
 * last step). Run it again before each use: a couple can turn the permission off at any time.
 *
 * Usage (from the repository root):
 *   pnpm ad-permissions
 *   pnpm ad-permissions --local    the local database instead of the cloud
 */
import { openDatabase } from './lib/database.mjs';

try {
  const { query, where } = await openDatabase({ local: process.argv.includes('--local') });
  const rows = await query(
    `SELECT slug, published_at FROM invitations
     WHERE published_at IS NOT NULL AND json_extract(draft, '$.promotion') = 1
     ORDER BY published_at DESC`,
  );
  if (rows.length === 0) console.log(`No couple has allowed it yet in ${where}.`);
  else {
    console.table(
      rows.map(({ slug, published_at }) => ({
        invitation: `/i/${slug}`,
        published: new Date(published_at).toISOString().slice(0, 10),
      })),
    );
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
