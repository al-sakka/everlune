// Personal invitations: the name typed, the signature drawn, the seal pressed, and the message it is sent in.
// node capture/personal.cjs   (AD_INVITE and AD_STATE as in ui.cjs; the guest must not exist yet)
const fs = require('node:fs');
const path = require('node:path');
const { chromium, BASE, OUT, HIDE } = require('./lib.cjs');
const { id } = JSON.parse(process.env.AD_INVITE);
const d = path.join(OUT, 'personal');
fs.mkdirSync(d, { recursive: true });
const boxes = {};
const box = async (l) => {
  const b = await l.boundingBox();
  return [b.x, b.y, b.width, b.height].map((v) => +v.toFixed(1));
};
const pad4 = (i) => String(i).padStart(4, '0');

/** "Layla & Omar", as a pen would write it, in the pad's 1000 × 400 box. */
const SIGNATURE = [
  [
    150, 200, 195, 120, 240, 55, 250, 32, 228, 30, 202, 80, 184, 160, 166, 240, 140, 296, 106, 306,
    98, 284, 132, 274, 190, 296, 240, 300, 282, 274, 304, 246, 284, 230, 258, 254, 268, 288, 298,
    264, 308, 240, 306, 286, 328, 284, 346, 238, 346, 280, 370, 282, 388, 238, 380, 320, 350, 376,
    326, 350, 372, 304, 416, 262, 446, 170, 452, 92, 434, 92, 428, 190, 434, 284, 458, 282, 486,
    246, 504, 236, 482, 230, 464, 262, 476, 290, 504, 262, 512, 238, 512, 286, 548, 272,
  ],
  [
    652, 292, 606, 236, 594, 206, 612, 186, 630, 206, 598, 244, 580, 276, 602, 298, 636, 276, 656,
    244,
  ],
  [
    782, 112, 726, 142, 700, 222, 730, 292, 794, 290, 842, 216, 828, 136, 780, 108, 752, 134, 796,
    164, 850, 150,
  ],
  [
    862, 238, 866, 290, 872, 254, 890, 236, 896, 288, 902, 254, 920, 236, 926, 288, 950, 278, 990,
    246, 970, 230, 948, 262, 962, 290, 990, 262, 998, 238, 998, 286, 1022, 278, 1038, 236, 1050,
    252, 1068, 244, 1064, 288, 1094, 270,
  ],
  [1060, 336, 880, 342, 660, 352, 480, 368],
];
const curve = (flat) => {
  const p = [];
  for (let i = 0; i < flat.length; i += 2) p.push([60 + (flat[i] - 98) * 0.88, flat[i + 1]]);
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[Math.max(0, i - 1)], p[i], p[i + 1], p[Math.min(p.length - 1, i + 2)]];
    const n = Math.max(2, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 13));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      out.push(
        [0, 1].map(
          (j) =>
            0.5 *
            (2 * b[j] +
              (c[j] - a[j]) * t +
              (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t +
              (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3),
        ),
      );
    }
  }
  return [...out, p[p.length - 1]];
};

(async () => {
  const b = await chromium.launch();
  const p = await (
    await b.newContext({
      viewport: { width: 1280, height: 1000 },
      deviceScaleFactor: 2,
      storageState: process.env.AD_STATE,
    })
  ).newPage();
  p.setDefaultTimeout(8000);
  await p.goto(`${BASE}/account/invite/${id}`);
  await p.addStyleTag({ content: HIDE });
  await p.waitForTimeout(1800);
  const card = async (name) => {
    const url = await p.evaluate(() =>
      document.querySelector('[class*="preview"] canvas').toDataURL('image/jpeg', 0.93),
    );
    fs.writeFileSync(path.join(d, name + '.jpg'), Buffer.from(url.split(',')[1], 'base64'));
  };
  const shot = (name) =>
    p.screenshot({ type: 'jpeg', quality: 92, path: path.join(d, name + '.jpg') });
  const form = p.locator('main form').first();
  const input = form.locator('input').first();
  await input.click();
  for (let i = 0; i <= 10; i++) {
    if (i) await p.keyboard.type('Sara Ahmed'[i - 1]);
    await p.waitForTimeout(130);
    await card('name' + pad4(i));
    await shot('form' + pad4(i));
  }
  boxes.form = await box(form.locator('xpath=..'));
  boxes.create = await box(p.getByRole('button', { name: 'Sign and create' }));
  await p.getByRole('button', { name: /sign by hand/ }).click();
  await p.waitForTimeout(500);
  const pad = p.locator('[class*="padCanvas"]');
  boxes.padCard = await box(p.locator('section', { has: pad }));
  boxes.pad = await box(pad);
  const [px, py, pw, ph] = boxes.pad;
  const pen = [];
  let n = 0;
  await shot('pad' + pad4(n));
  const strokes = SIGNATURE.map(curve);
  const total = strokes.reduce((s, x) => s + x.length, 0);
  let done = 0;
  for (const s of strokes) {
    for (const [i, [x, y]] of s.entries()) {
      await p.mouse.move(px + (x / 1000) * pw, py + (y / 400) * ph);
      if (!i) await p.mouse.down();
      done++;
      if (done / total >= (n + 1) / 60) {
        n++;
        pen.push([+(px + (x / 1000) * pw).toFixed(1), +(py + (y / 400) * ph).toFixed(1)]);
        await shot('pad' + pad4(n));
      }
    }
    await p.mouse.up();
  }
  boxes.pen = pen;
  boxes.use = await box(p.getByRole('button', { name: 'Use this signature' }));
  await p.getByRole('button', { name: 'Use this signature' }).click();
  await p.waitForTimeout(1200);
  await card('signed');
  await p.evaluate(() => scrollTo(0, 0));
  await shot('formSigned');
  // The seal, pressed frame by frame: the card's own animation, on a clock moved by hand.
  await p.evaluate(() => {
    let now = performance.now();
    const queue = [];
    performance.now = () => now;
    window.requestAnimationFrame = (f) => queue.push(f);
    window.__tick = (dt) => {
      now += dt;
      for (const f of queue.splice(0)) f(now);
    };
  });
  await p.getByRole('button', { name: 'Sign and create' }).click();
  await p.getByText('Signed and ready to send').waitFor();
  await p.waitForTimeout(600);
  for (let i = 0; i < 34; i++) {
    await p.evaluate(() => window.__tick(1000 / 60));
    await card('seal' + pad4(i));
  }
  await p.waitForTimeout(800);
  await p.evaluate(() => window.__tick(1000));
  await shot('ready');

  // The message, in the homepage's chat: the card as its picture, and the words the app sends.
  const q = await (
    await b.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 3 })
  ).newPage();
  await q.goto(BASE + '/');
  await q.addStyleTag({ content: HIDE });
  const fig = q.locator('figure[aria-label^="Example of the invitation"]');
  const scr = fig.locator('[class*="phoneScreen"]');
  await scr.scrollIntoViewIfNeeded();
  await q.waitForTimeout(1500);
  await q.evaluate(
    (src) => {
      const f = document.querySelector('figure[aria-label^="Example of the invitation"]');
      f.querySelector('[class*="waPreviewText"]').remove();
      const im = f.querySelector('[class*="waPreviewImage"]');
      im.style.cssText = 'aspect-ratio:4/5;height:auto;display:block;position:relative';
      im.innerHTML = `<img src="${src}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover">`;
      const t = f.querySelector('[class*="waIn"] [class*="waText"]'),
        link = t.querySelector('[class*="waLink"]'),
        meta = t.querySelector('[class*="waMeta"]');
      link.textContent = 'everlune.me/i/layla-and-omar/sara-ahmed';
      t.replaceChildren(
        'Dear Sara Ahmed, Layla & Omar would love you to be at their wedding. This invitation is just for you: ',
        link,
        meta,
      );
      f.querySelector('[class*="waOut"]').style.visibility = 'hidden';
      f.querySelector('[class*="waReaction"]').style.visibility = 'hidden';
    },
    'data:image/jpeg;base64,' + fs.readFileSync(path.join(d, 'seal0033.jpg')).toString('base64'),
  );
  await q.waitForTimeout(500);
  const [sx, sy, sw] = await box(scr);
  const rel = ([x, y, w, h]) => [x - sx, y - sy, w, h].map((v) => +((v * 390) / sw).toFixed(1));
  boxes.msg = rel(await box(fig.locator('[class*="waIn"]').first()));
  boxes.msgImage = rel(await box(fig.locator('[class*="waPreviewImage"]')));
  boxes.msgLink = rel(await box(fig.locator('[class*="waLink"]')));
  await scr.screenshot({ path: path.join(d, 'chat.png') });
  fs.writeFileSync(path.join(d, 'boxes.json'), JSON.stringify(boxes));
  console.log(JSON.stringify({ ...boxes, pen: boxes.pen.length }));
  await b.close();
})().catch((e) => {
  console.error(e.message.slice(0, 600));
  process.exit(1);
});
