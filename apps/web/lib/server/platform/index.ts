import 'server-only';
import { join } from 'node:path';
import { getCloudflareContext } from '@opennextjs/cloudflare';
import { type KvNamespace, KvBucket } from './kv';
import { patientDatabase } from './patient';
import type { ObjectBucket, Platform, SqlDatabase } from './types';

export type * from './types';

/**
 * The storage the app runs on.
 *
 *  - Cloudflare D1 (database, `DB` binding) and photos in Workers KV (`MEDIA_KV`) or, once
 *    bound, R2 (`MEDIA`, preferred). Used on the deployed Worker, and by `next dev`, which
 *    connects to the same cloud resources through Wrangler's remote bindings (next.config.ts).
 *  - A SQLite + filesystem stand-in under apps/web/.data, used when no bindings are available:
 *    `next start` (production builds run locally, the e2e tests), unit tests, or
 *    `EVERLUNE_PLATFORM=local next dev` to work offline.
 */

interface Bindings {
  readonly DB?: SqlDatabase;
  /** R2 bucket (needs R2 enabled on the account). */
  readonly MEDIA?: ObjectBucket;
  /** Workers KV namespace: the no-card alternative, used when there is no R2 bucket. */
  readonly MEDIA_KV?: KvNamespace;
}

/** True inside the Workers runtime (the deployed app and `opennextjs-cloudflare preview`). */
const onWorkers = (): boolean =>
  typeof navigator !== 'undefined' && navigator.userAgent === 'Cloudflare-Workers';

/** The D1/R2 bindings, when this request runs with a Cloudflare context. */
const cloudflare = (): Platform | undefined => {
  let env: Bindings | undefined;
  try {
    // Sync mode only reads a context that is already there (Worker, or `next dev` with
    // bindings); it never starts Wrangler, so `next start` stays on the local stand-in.
    env = getCloudflareContext().env as Bindings;
  } catch {
    return undefined;
  }
  const media = env.MEDIA ?? (env.MEDIA_KV ? new KvBucket(env.MEDIA_KV) : undefined);
  if (!env.DB || !media) return undefined;
  return { db: onWorkers() ? env.DB : patientDatabase(env.DB), media };
};

declare global {
  var __everlunePlatform: Promise<Platform> | undefined;
}

const dataDir = (): string => process.env['EVERLUNE_DATA_DIR'] ?? join(process.cwd(), '.data');

const local = (): Promise<Platform> => {
  globalThis.__everlunePlatform ??= import('./local').then(({ createLocalPlatform }) =>
    createLocalPlatform({
      dataDir: dataDir(),
      migrationsDir: join(process.cwd(), 'migrations'),
    }),
  );
  return globalThis.__everlunePlatform;
};

/** True when this request stores data in Cloudflare (D1 + KV/R2), false on the local stand-in. */
export const usesCloudflare = (): boolean => onWorkers() || cloudflare() !== undefined;

export const getPlatform = (): Promise<Platform> => {
  // Bindings are read per request: on Workers they belong to the request's environment.
  const platform = cloudflare();
  if (platform) return Promise.resolve(platform);
  if (onWorkers()) {
    return Promise.reject(
      new Error('The DB (D1) and MEDIA_KV/MEDIA bindings are missing: check wrangler.jsonc'),
    );
  }
  if (process.env['EVERLUNE_PLATFORM'] === 'cloudflare') {
    return Promise.reject(
      new Error(
        'EVERLUNE_PLATFORM=cloudflare but no Cloudflare bindings are available. Run `next dev` (remote bindings) or the deployed Worker.',
      ),
    );
  }
  return local();
};
