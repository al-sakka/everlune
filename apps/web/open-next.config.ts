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
  // The images settings (next.config.ts), and the address in sharing previews and calendar files.
  buildCommand: 'EVERLUNE_BUILD_TARGET=cloudflare EVERLUNE_SITE_URL=https://everlune.me pnpm build',
};
