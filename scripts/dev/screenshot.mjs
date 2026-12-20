#!/usr/bin/env node
/* global document -- referenced only inside callbacks Playwright evaluates in the page. */
/**
 * Captures screenshots of invitation pages for visual review.
 * Usage: node scripts/dev/screenshot.mjs <url> <out.png> [mobile|desktop] [full]
 * Uses reduced motion so scroll-driven reveals don't hide content in full-page captures.
 */
import { createRequire } from 'node:module';

const require = createRequire(new URL('../../apps/web/package.json', import.meta.url));
const { chromium, devices } = require('@playwright/test');

const [url, out, mode = 'mobile', full] = process.argv.slice(2);
if (!url || !out) {
  console.error('Usage: screenshot.mjs <url> <out.png> [mobile|desktop] [full]');
  process.exit(1);
}

const browser = await chromium.launch();
const context = await browser.newContext({
  ...(mode === 'desktop' ? { viewport: { width: 1440, height: 900 } } : devices['Pixel 7']),
  reducedMotion: 'reduce',
});
const page = await context.newPage();
await page.goto(url, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
// Load lazy images so full-page captures are complete.
await page.evaluate(async () => {
  for (const img of Array.from(document.images)) img.loading = 'eager';
  await Promise.all(Array.from(document.images).map((img) => img.decode().catch(() => undefined)));
});
await page.screenshot({ path: out, fullPage: full === 'full' });
await browser.close();
console.log(`saved ${out}`);
