import { defineCloudflareConfig } from '@opennextjs/cloudflare';
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache';

/*
 * Pre-rendered pages (homepage, samples) are served from the Worker's static assets. Couples'
 * invitations render on each request from D1, so a published change shows up immediately.
 */
export default {
  ...defineCloudflareConfig({
    incrementalCache: staticAssetsIncrementalCache,
  }),
  // Tells next.config.ts which images settings to use.
  buildCommand: 'EVERLUNE_BUILD_TARGET=cloudflare pnpm build',
};
