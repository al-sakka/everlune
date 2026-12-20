/**
 * The preview tool is a development aid. It is always available in `next dev`; production
 * builds include it only when EVERLUNE_ENABLE_PREVIEW=1 (used by e2e and performance runs).
 */
export const previewEnabled =
  process.env.NODE_ENV !== 'production' || process.env['EVERLUNE_ENABLE_PREVIEW'] === '1';
