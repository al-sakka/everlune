#!/usr/bin/env node
/* global document, window -- referenced only inside callbacks Playwright evaluates in the page. */
/**
 * Captures each template's opening frame at a phone viewport from the real showcase rendering
 * (/embed/<template>): the sealed envelope (<template>-envelope.webp, the homepage phone poster)
 * and the opened page (<template>.webp, the template cards), so they can never drift from the
 * implementation.
 *
 * Usage (with a dev or production server running):
 *   node scripts/capture-showcase-previews.mjs [--base http://localhost:3000]
 *     [--templates floral,floral-dark] [--openings]   # --openings: only the sealed openings
 *     [--language ar]   # the Arabic examples, into apps/web/public/previews/ar (committed)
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
    templates: { type: 'string', default: 'floral,floral-dark' },
    openings: { type: 'boolean', default: false },
    language: { type: 'string', default: 'en' },
  },
});

const arabic = values.language === 'ar';
const outDir = arabic
  ? join(root, 'apps/web/public/previews/ar')
  : join(root, 'apps/web/.site-photos/showcase-photos/previews'); // Not committed: upload with `node scripts/site-photos.mjs upload apps/web/.site-photos`.
await mkdir(outDir, { recursive: true });

/** The Arabic ones ship with the site, so they are as small as their largest use allows. */
const small = (png) => (arabic ? sharp(png).resize({ width: 600 }) : sharp(png));

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const template of values.templates.split(',')) {
  await page.goto(`${values.base}${arabic ? '/ar' : ''}/embed/${template}`, { waitUntil: 'load' });
  // The examples open with Floral's envelope on every load: open it, as a visitor would, and
  // let the card hand over to the page before capturing.
  const envelope = page.getByRole('dialog');
  const sealed = await envelope.waitFor({ state: 'visible', timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (sealed) {
    // The homepage phone starts on the sealed envelope: its poster is that first frame.
    await page.evaluate(() => document.fonts.ready);
    await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
    await page.waitForTimeout(1800);
    const sealedPng = await page.screenshot({ type: 'png' });
    const sealedFile = join(outDir, `${template}-envelope.webp`);
    const sealedInfo = await small(sealedPng).webp({ quality: 78 }).toFile(sealedFile);
    console.log(`${template}-envelope: ${Math.round(sealedInfo.size / 1024)} KB`);
    if (values.openings) continue;
    await page.keyboard.press('Enter');
    await envelope.waitFor({ state: 'detached', timeout: 8000 });
  }
  await page.evaluate(async () => {
    await document.fonts.ready;
    // Only images in view matter; lazy ones further down never load here.
    const visible = Array.from(document.images).filter((img) => {
      const box = img.getBoundingClientRect();
      return box.bottom > 0 && box.top < window.innerHeight && box.width > 0;
    });
    const settled = Promise.all(
      visible.map((img) => (img.complete ? undefined : img.decode().catch(() => undefined))),
    );
    await Promise.race([settled, new Promise((resolve) => setTimeout(resolve, 10_000))]);
  });
  // Hide the dev server's overlay badge (`next dev`), and the scroll hint and music toggle,
  // which belong to the live page, not a still.
  await page.addStyleTag({
    content: 'nextjs-portal,[data-opening]{display:none!important}',
  });
  // Let the opening curtain and title focus-pull (floral cinema.module.css) settle.
  await page.waitForTimeout(2600);
  const png = await page.screenshot({ type: 'png' });
  const file = join(outDir, `${template}.webp`);
  const info = await small(png).webp({ quality: 78 }).toFile(file);
  console.log(`${template}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
}
await browser.close();
