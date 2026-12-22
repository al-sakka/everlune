#!/usr/bin/env node
/* global document, window -- referenced only inside callbacks Playwright evaluates in the page. */
/**
 * Captures each template's opening frame at a phone viewport from the real showcase rendering
 * (/embed/<template>). Used as the homepage phone poster and the template card images, so they
 * can never drift from the implementation.
 *
 * Usage (with a dev or production server running):
 *   node scripts/capture-showcase-previews.mjs [--base http://localhost:3000]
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
  },
});

const outDir = join(root, 'apps/web/public/showcase-photos/previews');
await mkdir(outDir, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const template of values.templates.split(',')) {
  await page.goto(`${values.base}/embed/${template}`, { waitUntil: 'load' });
  // The examples open with Floral's envelope on every load: open it, as a visitor would, and
  // let the card hand over to the page before capturing.
  const envelope = page.getByRole('dialog');
  const sealed = await envelope.waitFor({ state: 'visible', timeout: 5000 }).then(
    () => true,
    () => false,
  );
  if (sealed) {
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
  // Hide the dev server's overlay badge when capturing from `next dev`.
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  // Let the opening curtain and title focus-pull (floral cinema.module.css) settle.
  await page.waitForTimeout(2600);
  const png = await page.screenshot({ type: 'png' });
  const file = join(outDir, `${template}.webp`);
  const info = await sharp(png).webp({ quality: 78 }).toFile(file);
  console.log(`${template}: ${info.width}x${info.height}, ${Math.round(info.size / 1024)} KB`);
}
await browser.close();
