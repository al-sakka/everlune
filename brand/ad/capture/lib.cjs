// Shared by the capture scripts: opens a page of the real app and steps its time and scroll by hand,
// so every frame is exact however slow the machine is.
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const root = path.resolve(__dirname, '../../..');
const playwright = createRequire(path.join(root, 'apps/web/package.json'))('@playwright/test');
// The app uses the device's own font. Linux has none of the ones it asks for and falls back to an Arial copy, so the
// captures use Inter, the closest free face to the iPhone's and the Mac's. The page's security policy would block it.
const chromium = {
  launch: async (o) => {
    const b = await playwright.chromium.launch(o);
    const open = b.newContext.bind(b);
    b.newContext = (c) => open({ ...c, bypassCSP: true });
    return b;
  },
};
const inter = fs.readFileSync(
  path.resolve(
    __dirname,
    '../node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2',
  ),
);
const BASE = process.env.AD_BASE ?? 'http://localhost:3210';
const OUT = path.resolve(__dirname, '../public/cap');
const HIDE =
  `@font-face{font-family:AdSans;font-weight:100 900;src:url(data:font/woff2;base64,${inter.toString('base64')})}` +
  ':root,:root *{--site-sans:AdSans!important}' +
  'nextjs-portal,[data-opening] ~ button,.sw-hint{display:none!important}html{scrollbar-width:none}::-webkit-scrollbar{display:none}';

const step = (page, dt, y) =>
  page.evaluate(
    ([dt, y]) => {
      if (y !== null) window.scrollTo({ top: y, behavior: 'instant' });
      for (const a of document.getAnimations()) {
        if (a.timeline !== document.timeline) continue;
        const end = a.effect.getComputedTiming().endTime;
        if (a.__t === undefined) {
          a.__t = Number(a.currentTime ?? 0);
          a.pause();
        }
        a.__t += dt;
        if (a.__t >= end && Number.isFinite(end)) a.finish();
        else a.currentTime = a.__t;
      }
    },
    [dt, y ?? null],
  );
/** Loads every photo by walking the page once, then returns to the top. */
const warm = async (page, to = 1) => {
  await page.evaluate(async (to) => {
    const h = document.documentElement.scrollHeight * to;
    for (let y = 0; y < h; y += innerHeight * 0.9) {
      scrollTo({ top: y, behavior: 'instant' });
      await new Promise((r) => setTimeout(r, 45));
    }
    document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
    await Promise.race([
      Promise.all([...document.images].map((i) => i.decode().catch(() => 0))),
      new Promise((r) => setTimeout(r, 4000)),
    ]);
    scrollTo({ top: 0, behavior: 'instant' });
  }, to);
  await page.waitForTimeout(400);
};
const smooth = (t) => t * t * t * (t * (t * 6 - 15) + 10);
module.exports = { root, chromium, BASE, OUT, HIDE, step, warm, smooth };
