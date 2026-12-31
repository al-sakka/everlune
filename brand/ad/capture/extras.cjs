// The rest of the invitation, one still each, at night. node capture/extras.cjs
const fs = require('node:fs');
const path = require('node:path');
const { chromium, BASE, OUT, HIDE, warm } = require('./lib.cjs');
const JOBS = [
  ['countdown', 'celestial-dark', 'timer'],
  ['calendar', 'deco-dark', 'when'],
  ['map', 'voyage-dark', 'where'],
  ['schedule', 'pearl-dark', 'items'],
  ['gallery', 'andalus-dark', 'window-b'],
  ['rsvp', 'dunes-dark', 'reply'],
];
(async () => {
  const d = path.join(OUT, 'extras');
  fs.mkdirSync(d, { recursive: true });
  const b = await chromium.launch();
  await Promise.all(
    JOBS.map(async ([name, id, layer]) => {
      const p = await (
        await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
      ).newPage();
      await p.goto(`${BASE}/embed/${id}`, { waitUntil: 'load' });
      await p.addStyleTag({ content: HIDE });
      await p.waitForTimeout(1200);
      await p.keyboard.press('Enter');
      await p
        .getByRole('dialog')
        .waitFor({ state: 'detached', timeout: 9000 })
        .catch(() => {});
      await p.addStyleTag({ content: '[data-opening]{display:none!important}' });
      await warm(p);
      const at = await p.evaluate(
        (l) => Number(document.querySelector(`[data-sw-layer="${l}"]`).dataset.swAt.split(' ')[1]),
        layer,
      );
      await p.evaluate((y) => scrollTo({ top: y, behavior: 'instant' }), at * 844);
      await p.waitForTimeout(1500);
      await p.screenshot({ type: 'jpeg', quality: 90, path: path.join(d, name + '.jpg') });
    }),
  );
  await b.close();
})();
