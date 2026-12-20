#!/usr/bin/env node
/* global document -- referenced only inside callbacks Playwright evaluates in the page. */
/**
 * Generates each template's manifest preview image (1200×900 JPEG) from its real rendering,
 * so previews can never drift from the implementation.
 *
 * Usage (with a dev or preview-enabled production server running):
 *   node scripts/capture-template-previews.mjs [--base http://localhost:3000] [--sample en-classic]
 */
import { mkdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import sharp from 'sharp';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(join(root, 'apps/web/package.json'));
const { chromium } = require('@playwright/test');

const { values } = parseArgs({
  options: {
    base: { type: 'string', default: 'http://localhost:3000' },
    sample: { type: 'string', default: 'en-classic' },
    templates: { type: 'string', default: 'minimalist,luxury,floral' },
  },
});

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: 1200, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
});
for (const template of values.templates.split(',')) {
  await page.goto(`${values.base}/preview/${template}/${values.sample}`, {
    waitUntil: 'networkidle',
  });
  await page.evaluate(() => document.fonts.ready);
  const png = await page.screenshot({ type: 'png' });
  const dir = join(root, 'apps/web/public/templates', template);
  await mkdir(dir, { recursive: true });
  await sharp(png)
    .jpeg({ quality: 80, progressive: true, mozjpeg: true })
    .toFile(join(dir, 'preview.jpg'));
  console.log(`captured ${template}`);
}
await browser.close();
