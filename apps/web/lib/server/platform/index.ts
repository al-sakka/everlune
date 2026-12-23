import 'server-only';
import { join } from 'node:path';
import type { Platform } from './types';

export type * from './types';

/**
 * The storage the app runs on. On Cloudflare Workers the deployment sets
 * `globalThis.__everlunePlatform` from its D1/R2 bindings before handling requests; everywhere
 * else (local development, `next start`, tests) a SQLite + filesystem stand-in is used.
 */
declare global {
  var __everlunePlatform: Platform | Promise<Platform> | undefined;
}

export const getPlatform = (): Promise<Platform> => {
  globalThis.__everlunePlatform ??= import('./local').then(({ createLocalPlatform }) =>
    createLocalPlatform({
      dataDir: process.env['EVERLUNE_DATA_DIR'] ?? join(process.cwd(), '.data'),
      migrationsDir: join(process.cwd(), 'migrations'),
    }),
  );
  return Promise.resolve(globalThis.__everlunePlatform);
};
