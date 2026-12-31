// The invitations themselves. node capture/worlds.cjs [open|film|story|wall ...]
const fs = require('node:fs');
const path = require('node:path');
const { chromium, BASE, OUT, HIDE, step, warm, smooth } = require('./lib.cjs');
const IDS = ['floral', 'celestial', 'deco', 'andalus', 'pearl', 'voyage', 'dunes'];
const want = process.argv.slice(2);
const L = { viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 };
const P = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 };
const dir = (n) => {
  const d = path.join(OUT, n);
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const shot = (page, d, i, q = 90) =>
  page.screenshot({
    type: 'jpeg',
    quality: q,
    path: path.join(d, String(i).padStart(4, '0') + '.jpg'),
  });

const opened = async (b, id, opts) => {
  const page = await (await b.newContext(opts)).newPage();
  await page.goto(`${BASE}/embed/${id}`, { waitUntil: 'load' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(1200);
  const d = page.getByRole('dialog');
  if (await d.isVisible().catch(() => false)) {
    await page.keyboard.press('Enter');
    await d.waitFor({ state: 'detached', timeout: 9000 }).catch(() => {});
  }
  await page.waitForTimeout(1500);
  await page.addStyleTag({ content: '[data-opening]{display:none!important}' });
  return page;
};
/** A path through the keys with no corner in its speed (monotone cubic). */
const glide = (keys) => {
  const slope = keys.slice(1).map(([x, y], i) => (y - keys[i][1]) / (x - keys[i][0]));
  const m = keys.map((_, i) =>
    i === 0 || i === keys.length - 1
      ? 0
      : (2 * slope[i - 1] * slope[i]) / (slope[i - 1] + slope[i] || 1),
  );
  return (x) => {
    let k = 0;
    while (k < keys.length - 2 && x >= keys[k + 1][0]) k++;
    const [a, va] = keys[k];
    const [b, vb] = keys[k + 1];
    const h = b - a;
    const t = (x - a) / h;
    return (
      (2 * t ** 3 - 3 * t ** 2 + 1) * va +
      (t ** 3 - 2 * t ** 2 + t) * h * m[k] +
      (3 * t ** 2 - 2 * t ** 3) * vb +
      (t ** 3 - t ** 2) * h * m[k + 1]
    );
  };
};
const jobs = [];
const add = (kind, name, run) => {
  if (!want.length || want.includes(kind)) jobs.push({ name, run });
};

add('open', 'open', async (b) => {
  const page = await (await b.newContext({ ...P, deviceScaleFactor: 2.5 })).newPage();
  await page.clock.install();
  await page.goto(`${BASE}/embed/floral?envelope`, { waitUntil: 'load' });
  await page.addStyleTag({ content: HIDE });
  await page.waitForTimeout(2500);
  await page.clock.pauseAt(new Date(Date.now() + 1000)); // from here, time moves only with runFor
  const d = dir('open');
  await step(page, 2500);
  const tick = async () => {
    await page.clock.runFor(16);
    await step(page, 1000 / 60);
  };
  for (let i = 0; i < 6; i++) {
    await tick();
    await shot(page, d, i);
  }
  await page.evaluate(() =>
    document.querySelector('[data-opening] [role="dialog"] button').click(),
  );
  for (let i = 6; i < 260; i++) {
    await tick();
    await shot(page, d, i);
  }
});

add('film', 'film', async (b) => {
  // Hero → the wreath → the couple → their story: a rest on each, and a second for every change between them.
  const page = await opened(b, 'floral', L);
  await warm(page, 0.45);
  const d = dir('film');
  const keys = [
    [0, 0],
    [84, 0.85],
    [150, 1.5],
    [184, 2.36],
    [244, 3],
    [292, 4.28],
    [354, 5],
    [380, 5.6],
    [414, 5.63],
  ];
  const at = glide(keys);
  for (let i = 0; i < 414; i++) {
    await step(page, 1000 / 60, at(i) * 720);
    await shot(page, d, i);
  }
});

for (const id of IDS) {
  add('story', 'story-' + id, async (b) => {
    const page = await opened(b, id, L);
    await warm(page, 0.35);
    const d = dir('story-' + id);
    for (let i = 0; i < 40; i++) {
      await step(page, i ? 1000 / 60 : 0, (5.6 + i * 0.0012) * 720);
      if (!i) {
        await page.waitForTimeout(350);
        const box = await page.evaluate(() => {
          const im = [...document.images].filter(
            (x) =>
              x.src.includes('childhood-together') || x.currentSrc.includes('childhood-together'),
          );
          return im.map((x) => {
            const r = x.getBoundingClientRect();
            return [r.x * 1.5, r.y * 1.5, r.width * 1.5, r.height * 1.5];
          });
        });
        fs.writeFileSync(path.join(d, 'box.json'), JSON.stringify(box));
      }
      await shot(page, d, i);
    }
  });
  for (const mood of ['', '-dark'])
    add('wall', 'wall-' + id + mood, async (b) => {
      const page = await opened(b, id + mood, P);
      const d = dir('wall-' + id + mood);
      for (let i = 0; i < 130; i++) {
        await step(page, 1000 / 30, smooth(i / 129) * 0.3 * 844);
        await shot(page, d, i, 86);
      }
    });
}

(async () => {
  const b = await chromium.launch();
  const t0 = Date.now();
  await Promise.all(
    Array.from({ length: Number(process.env.AD_WORKERS ?? 5) }, async () => {
      for (let j; (j = jobs.shift());) {
        try {
          await j.run(b);
          console.log(j.name, ((Date.now() - t0) / 1000).toFixed(0) + 's');
        } catch (e) {
          console.log('FAILED', j.name, e.message.slice(0, 300));
          process.exitCode = 1;
        }
      }
    }),
  );
  await b.close();
})();
