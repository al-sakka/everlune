import type { NextConfig } from 'next';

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
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // No floating "N" dev-tools button over the pages (errors still show as an overlay).
  devIndicators: false,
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
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 828, 1080, 1280, 1920, 2560],
    imageSizes: [256, 384],
    // 82 keeps photographs crisp on high-density phones; 70 showed visible softening.
    qualities: [82],
    // Sample media is immutable; real customer uploads will use content-hashed URLs.
    minimumCacheTTL: 60 * 60 * 24 * 365,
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
    return Promise.resolve([
      { source: '/((?!embed/).*)', headers: security },
      { source: '/embed/:path*', headers: embedSecurity },
      // `:file+` (not `*`): `/samples` itself is a page and must not be cached as immutable.
      {
        source: '/samples/:file+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        source: '/showcase-photos/:file+',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]);
  },
};

export default nextConfig;
