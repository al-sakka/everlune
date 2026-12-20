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
    qualities: [70],
    // Sample media is immutable; real customer uploads will use content-hashed URLs.
    minimumCacheTTL: 60 * 60 * 24 * 365,
  },
  headers() {
    const security = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      {
        key: 'Permissions-Policy',
        value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
      },
      ...(isProduction ? [{ key: 'Content-Security-Policy', value: csp }] : []),
    ];
    return Promise.resolve([
      { source: '/:path*', headers: security },
      {
        source: '/samples/:file*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
    ]);
  },
};

export default nextConfig;
