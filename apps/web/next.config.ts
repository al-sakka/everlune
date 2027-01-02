import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';

/** The visitor's choice (lib/language.ts, which this file cannot import). */
const LANGUAGE_COOKIE = 'everlune-language';

/**
 * `next dev` connects to the real Cloudflare D1 database and KV photo store (Wrangler remote
 * bindings, wrangler.jsonc), so photos and invitations made while developing are stored in the
 * cloud. Set EVERLUNE_PLATFORM=local to work offline on the SQLite + files stand-in instead.
 * Production builds don't start Wrangler: the deployed Worker provides the bindings itself.
 */
declare global {
  var __everluneCloudflareDev: Promise<void> | undefined;
}

interface DevBindings {
  readonly DB?: { prepare(query: string): { first(): Promise<unknown> } };
}

const answers = (query: Promise<unknown>, ms: number) =>
  Promise.race([
    query.then(() => true),
    new Promise<boolean>((resolve) => setTimeout(resolve, ms, false)),
  ]);

/**
 * Wrangler's remote connection drops the first request of each session (it never resolves),
 * so a throwaway query goes first, retried until D1 answers, before any real request.
 */
const warmUp = async (env: DevBindings) => {
  if (!env.DB) return;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    if (await answers(env.DB.prepare('SELECT 1').first(), 5000)) return;
  }
  throw new Error('Cloudflare D1 did not answer within 30 seconds');
};

const connectCloudflareForDev = async () => {
  if (process.env['EVERLUNE_PLATFORM'] === 'local') return;
  const { getCloudflareContext, initOpenNextCloudflareForDev } =
    await import('@opennextjs/cloudflare');
  try {
    await initOpenNextCloudflareForDev();
    let env: DevBindings | undefined;
    try {
      // Only the process that serves requests holds the context (see the adapter's docs).
      env = getCloudflareContext().env as DevBindings;
    } catch {
      return;
    }
    await warmUp(env);
  } catch (error) {
    console.warn(
      '\n[everlune] Could not connect to Cloudflare D1/KV, so this dev server stores data locally in .data/.',
      '\n  Check the CLOUDFLARE_API_TOKEN permissions (Workers Scripts, D1 and Workers KV Storage: Edit)',
      'and the database_id in wrangler.jsonc, or set EVERLUNE_PLATFORM=local to silence this.',
      `\n  ${error instanceof Error ? error.message : String(error)}\n`,
    );
  }
};

const isProduction = process.env.NODE_ENV === 'production';

/**
 * Content Security Policy. Invitations render server-side with no third-party resources, so
 * everything is same-origin. `'unsafe-inline'` for scripts is required by Next.js's inline
 * bootstrap on statically generated pages (nonces would force dynamic rendering); React's
 * escaping plus strict input validation remain the primary XSS defences.
 */
const csp = [
  "default-src 'self'",
  "script-src 'self' 'unsafe-inline'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self'",
  // blob: the film, when it had to be fetched whole (components/landing/Film.tsx).
  "media-src 'self' blob:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

/**
 * The payment page also runs Paymob's Pixel SDK: its card fields are frames from Paymob, it calls
 * Paymob's API, loads Google Pay's script and embeds its fonts as data URIs. Only that page is
 * loosened, and only for Paymob and Google Pay.
 */
const checkoutCsp = csp
  .replace(
    "script-src 'self' 'unsafe-inline'",
    "script-src 'self' 'unsafe-inline' https://pay.google.com",
  )
  .replace("font-src 'self'", "font-src 'self' data:")
  .replace(
    "connect-src 'self'",
    "connect-src 'self' https://*.paymob.com https://pay.google.com https://google.com https://www.google.com",
  )
  .replace("form-action 'self'", "form-action 'self' https://*.paymob.com")
  .concat('; frame-src https://*.paymob.com https://pay.google.com');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No floating "N" dev-tools button over the pages (errors still show as an overlay).
  devIndicators: false,
  /*
   * Testing on a phone through a Cloudflare quick tunnel (`cloudflared tunnel --url ...`): the
   * dev server otherwise refuses its live-reload connection to the tunnel's hostname, and the
   * pages never become interactive there (no envelope, a payment form stuck loading).
   * The same goes for 127.0.0.1, which the dev server does not take for localhost.
   * Development only; production ignores it.
   */
  allowedDevOrigins: ['127.0.0.1', '*.trycloudflare.com'],
  poweredByHeader: false,
  // Workspace packages ship TypeScript source; Next compiles them (no stale dist builds).
  transpilePackages: [
    '@everlune/invitation-core',
    '@everlune/invitation-react',
    '@everlune/invitation-templates',
    '@everlune/fixtures',
  ],
  experimental: {
    // Multiple root layouts (per-invitation <html lang dir>) need a routing-level 404.
    globalNotFound: true,
  },
  images: {
    /*
     * Cloudflare's optimiser only finds files in the static assets, so it answers 404 for photos
     * served from KV (/samples, /showcase-photos, /media), and without the paid Images binding it
     * never resizes. The deployed Worker therefore links to the photos directly.
     * Set by open-next.config.ts; `next start` and the tests keep the optimiser.
     */
    unoptimized: process.env['EVERLUNE_BUILD_TARGET'] === 'cloudflare',
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 828, 1080, 1280, 1920, 2560],
    imageSizes: [256, 384],
    // 82 keeps photographs crisp on high-density phones; 70 showed visible softening.
    qualities: [82],
    // Sample media is immutable; real customer uploads will use content-hashed URLs.
    minimumCacheTTL: 60 * 60 * 24 * 365,
  },
  redirects() {
    // One address for everyone: sign-in cookies and payments belong to it. Not for /api, where
    // Paymob may still confirm a payment started at the old address.
    return Promise.resolve([
      {
        source: '/:path((?!api/).*)*',
        has: [
          { type: 'host', value: '(?:www\\.everlune\\.me|everlune\\.[a-z0-9-]+\\.workers\\.dev)' },
        ],
        destination: 'https://everlune.me/:path*',
        permanent: true,
      },
      // The pages' own folder is not an address: English has the plain ones.
      { source: '/en', destination: '/', permanent: true },
      {
        source: '/en/:page(showcase|embed)/:template',
        destination: '/:page/:template',
        permanent: true,
      },
      // Arabic readers get the Arabic pages: the ones who chose it, and the ones who have not
      // chosen and whose browser asks for it before English. Never kept by a browser: they may
      // change it.
      ...['/', '/showcase/:template'].flatMap((source) => {
        const destination = source === '/' ? '/ar' : `/ar${source}`;
        return [
          {
            source,
            has: [{ type: 'cookie' as const, key: LANGUAGE_COOKIE, value: 'ar' }],
            destination,
            permanent: false,
          },
          {
            source,
            missing: [{ type: 'cookie' as const, key: LANGUAGE_COOKIE }],
            has: [
              {
                type: 'header' as const,
                key: 'accept-language',
                value: '(?:(?!en)[^,]*,\\s*)*ar(?:[-,;].*)?',
              },
            ],
            destination,
            permanent: false,
          },
        ];
      }),
    ]);
  },
  rewrites() {
    // The homepage and the examples are made once per language, in app/(showcase)/[lang].
    return Promise.resolve([
      { source: '/', destination: '/en' },
      { source: '/:page(showcase|embed)/:template', destination: '/en/:page/:template' },
    ]);
  },
  headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        // No interest-cohort/browsing-topics: both ad-tracking APIs are retired, and browsers
        // log a console error for features they do not recognise.
        value: 'camera=(), microphone=(), geolocation=()',
      },
      ...(isProduction ? [{ key: 'Content-Security-Policy', value: csp }] : []),
    ];
    // The homepage's phone preview frames /embed/*; every other page refuses to be framed.
    const embedSecurity = security.map((header) =>
      header.key === 'Content-Security-Policy'
        ? {
            ...header,
            value: header.value.replace("frame-ancestors 'none'", "frame-ancestors 'self'"),
          }
        : header,
    );
    const checkoutSecurity = security.map((header) =>
      header.key === 'Content-Security-Policy' ? { ...header, value: checkoutCsp } : header,
    );
    return Promise.resolve([
      { source: '/((?!(?:ar/)?embed/|checkout$).*)', headers: security },
      { source: '/embed/:path*', headers: embedSecurity },
      { source: '/ar/embed/:path*', headers: embedSecurity },
      { source: '/checkout', headers: checkoutSecurity },
      // Site photos (/samples/…, /showcase-photos/…, /templates/…) set their own caching:
      // lib/server/site-photos.ts.
    ]);
  },
};

export default async function config(phase: string): Promise<NextConfig> {
  // The config is evaluated more than once per dev server: connect once.
  if (phase === PHASE_DEVELOPMENT_SERVER) {
    globalThis.__everluneCloudflareDev ??= connectCloudflareForDev();
    await globalThis.__everluneCloudflareDev;
  }
  return nextConfig;
}
