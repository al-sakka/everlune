// The product's own screens, one picture per state. Needs the app running against its mock providers.
// node capture/ui.cjs [editor|guests|whatsapp|sara ...]   (AD_INVITE = JSON {id, link} of a published invitation)
const fs = require('node:fs');
const path = require('node:path');
const { createHmac } = require('node:crypto');
const { root, chromium, BASE, OUT, HIDE, step } = require('./lib.cjs');
const { id: LIVE_ID, link: LIVE } = JSON.parse(process.env.AD_INVITE);
const STATE = process.env.AD_STATE;
const MOCK = 'http://localhost:3299';
const want = process.argv.slice(2);
const boxes = {};
const dir = (n) => {
  const d = path.join(OUT, n);
  fs.mkdirSync(d, { recursive: true });
  return d;
};
const save = (p, d, n) =>
  p.screenshot({ type: 'jpeg', quality: 92, path: path.join(d, n + '.jpg') });
const box = async (l) => {
  const b = await l.boundingBox();
  return b && [b.x, b.y, b.width, b.height].map((v) => +v.toFixed(1));
};
const brandHost = (p) =>
  p.evaluate(() => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode())
      w.currentNode.data = w.currentNode.data
        .replace(/localhost:\d+|everlune\.app/g, 'everlune.me')
        .replace(/layla-and-omar-\d+/g, 'layla-and-omar');
  });
const DESK = { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2.5 };

const jobs = {
  async editor(b) {
    const c = await b.newContext(DESK),
      p = await c.newPage(),
      d = dir('editor');
    p.setDefaultTimeout(10000);
    await p.route(/^https:\/\/([a-z0-9-]+\.)*(paymob\.com|pay\.google\.com)\//, (r) => r.abort());
    await p.goto(BASE + '/create');
    await p.getByRole('link', { name: 'Begin' }).click();
    await p.getByRole('link', { name: 'Continue with Google' }).click();
    await p.waitForURL(/\/checkout$/);
    const email = (await p.getByText(/^Signed in as /).textContent())
      .replace('Signed in as ', '')
      .trim();
    let it;
    for (let i = 0; i < 40 && !it; i++) {
      const r = await c.request.get(`${MOCK}/__intention?email=${encodeURIComponent(email)}`);
      if (r.ok()) it = await r.json();
      else await p.waitForTimeout(200);
    }
    const o = {
      id: Math.floor(Math.random() * 1e9),
      pending: false,
      amount_cents: it.amount,
      success: true,
      is_auth: false,
      is_capture: false,
      is_standalone_payment: true,
      is_voided: false,
      is_refunded: false,
      is_3d_secure: true,
      integration_id: 4001,
      has_parent_transaction: false,
      order: { id: it.intention_order_id, merchant_order_id: it.special_reference },
      created_at: new Date().toISOString(),
      currency: it.currency,
      error_occured: false,
      owner: 1,
      source_data: { type: 'card', pan: '2346', sub_type: 'MasterCard' },
    };
    const f = [
      o.amount_cents,
      o.created_at,
      o.currency,
      false,
      false,
      o.id,
      4001,
      true,
      false,
      false,
      false,
      true,
      false,
      o.order.id,
      1,
      false,
      '2346',
      'MasterCard',
      'card',
      true,
    ];
    await c.request.post(
      `${BASE}/api/payments/paymob?hmac=${createHmac('sha512', 'e2e-paymob-hmac').update(f.map(String).join('')).digest('hex')}`,
      { data: { type: 'TRANSACTION', obj: o } },
    );
    await p.waitForURL(/\/create\/[a-z0-9]+$/, { timeout: 20000 });
    await p.addStyleTag({ content: HIDE });
    await p.waitForTimeout(600);
    const names = p.getByLabel('Full name');
    boxes.bride = await box(names.first());
    boxes.groom = await box(names.nth(1));
    for (const [k, n, text] of [
      ['a', 0, 'Layla Haddad'],
      ['b', 1, 'Omar Khalil'],
    ]) {
      await names.nth(n).click();
      for (let i = 0; i <= text.length; i++) {
        if (i) await p.keyboard.type(text[i - 1]);
        await p.waitForTimeout(70);
        await save(p, d, k + String(i).padStart(2, '0'));
      }
    }
    boxes.pair = await box(p.locator('[class*="pair"]').first());
    await p.waitForTimeout(1200);
    await p.goto(p.url().split('#')[0] + '#look');
    await p.waitForTimeout(900);
    await p.evaluate(async () => {
      document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
      await Promise.all([...document.images].map((i) => i.decode().catch(() => 0)));
    });
    const pick = (t) => p.locator('label', { has: p.getByText(t, { exact: true }) }).first();
    await p.evaluate(() => scrollTo(0, 120));
    await p.waitForTimeout(400);
    await save(p, d, 'look0');
    for (const [i, t] of ['Celestial', 'Andalus', 'Pearl', 'Floral'].entries()) {
      boxes['look' + t] = await box(pick(t));
      await pick(t).click();
      await p.waitForTimeout(400);
      await save(p, d, 'look' + (i + 1));
    }
    await p.locator('nav,aside,ol').getByText('Publish', { exact: true }).first().click();
    await p.waitForTimeout(1500);
    await brandHost(p);
    const pub = p.getByRole('button', { name: 'Publish invitation' });
    if (await pub.count()) {
      await pub.scrollIntoViewIfNeeded();
      await p.evaluate(() => scrollBy(0, 200));
      await p.waitForTimeout(300);
      boxes.publish = await box(pub);
      await save(p, d, 'publish');
    }
  },
  async guests(b) {
    const c = await b.newContext({ ...DESK, storageState: STATE }),
      p = await c.newPage(),
      d = dir('guests');
    const G = [
      ['Youssef Nabil', 2],
      ['Mariam Adel', 1],
      ['Khalid Al Mansoori', 4],
      ['Nour Hassan', 2],
      ['The Farouk family', 4],
      ['Dina Samir', 2],
      ['Hamad Al Suwaidi', 3],
      ['Karim Mostafa', 2],
      ['Reem Al Zaabi', 3],
      ['Aunt Hoda', 2],
      ['Tamer Fathy', 4],
      ['Jana Wael', 1],
      ['Faisal Rahman', 2],
      ['Laila Mansour', 3],
      ['The Khalil family', 4],
      ['Amira Saleh', 2],
      ['Ziad Haddad', 4],
      ['Hana Ibrahim', 2],
      ['Rashid Al Amri', 4],
      ['Yasmin Fouad', 2],
      ['Uncle Sami', 3],
    ];
    let n = 0;
    const snap = async () => {
      await p.goto(`${BASE}/account/guests/${LIVE_ID}`);
      await p.addStyleTag({ content: HIDE });
      await p.waitForTimeout(500);
      await save(p, d, String(n++));
      boxes['guests' + (n - 1)] = (await p.locator('main').innerText())
        .slice(0, 110)
        .replace(/\s+/g, ' ');
    };
    await snap();
    for (const [i, [name, guests]] of G.entries()) {
      const r = await c.request.post(LIVE + '/rsvp', {
        data: { attending: guests > 0, name, guests, phone: '', note: '', website: '' },
      });
      if (!r.ok()) console.log('rsvp', name, r.status(), await r.text());
      await p.waitForTimeout(15);
      if ([0, 1, 2, 4, 6, 8, 11, 14, 17, 20].includes(i)) await snap();
    }
    boxes.tile = await box(p.getByText('guests coming').first().locator('xpath=..'));
  },
  async whatsapp(b) {
    const p = await (
        await b.newContext({ viewport: { width: 1280, height: 1000 }, deviceScaleFactor: 3 })
      ).newPage(),
      d = dir('wa');
    await p.goto(BASE + '/');
    await p.addStyleTag({ content: HIDE });
    const fig = p.locator('figure[aria-label^="Example of the invitation"]'),
      scr = fig.locator('[class*="phoneScreen"]');
    await scr.scrollIntoViewIfNeeded();
    await brandHost(p);
    await p.evaluate(() => {
      document.querySelectorAll('img').forEach((i) => (i.loading = 'eager'));
    });
    await p.waitForTimeout(2500);
    boxes.waScreen = await box(scr);
    boxes.waIn = await box(fig.locator('[class*="waIn"]').first());
    boxes.waOut = await box(fig.locator('[class*="waOut"]').first());
    const css = await p.addStyleTag({
      content:
        '[class*="waIn_"],[class*="waIn"]:not([class*="waInput"]),[class*="waOut"]{visibility:hidden!important}',
    });
    await scr.screenshot({ path: path.join(d, 'empty.png') });
    await css.evaluate((e) => {
      e.textContent = '[class*="waOut"],[class*="waReaction"]{visibility:hidden!important}';
    });
    await scr.screenshot({ path: path.join(d, 'in.png') });
    await css.evaluate((e) => {
      e.textContent = '';
    });
    await scr.screenshot({ path: path.join(d, 'out.png') });
  },
  async sara(b) {
    const p = await (await b.newContext({ ...PHONE, hasTouch: true, isMobile: true })).newPage(),
      d = dir('sara'),
      s = dir('sheet');
    await p.route('**/rsvp', (r) =>
      r.request().method() === 'POST'
        ? r.fulfill({ json: { ok: true, token: 'demo' } })
        : r.continue(),
    );
    await p.clock.install();
    await p.goto(LIVE + '?to=Sara%20Ahmed', { waitUntil: 'load' });
    await p.addStyleTag({ content: HIDE });
    await p.waitForTimeout(2500);
    await p.clock.pauseAt(new Date(Date.now() + 1000));
    await step(p, 2500);
    const tick = async (n = 16) => {
      await p.clock.runFor(n);
      await step(p, 1000 / 60);
    };
    let i = 0;
    const f = async (dd) => {
      await tick();
      await save(p, dd, String(i++).padStart(4, '0'));
    };
    await f(d);
    await f(d);
    await p.evaluate(() => document.querySelector('[data-opening] [role="dialog"] button').click());
    while (i < 90) await f(d);
    for (let k = 0; k < 60; k++) await tick(100);
    await p.evaluate(() =>
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }),
    );
    for (let k = 0; k < 20; k++) {
      await p.waitForTimeout(30);
      await tick(60);
    }
    i = 0;
    await f(s);
    boxes.reply = await box(p.getByRole('button', { name: 'Reply now' }));
    await p.evaluate(() =>
      [...document.querySelectorAll('button')]
        .find((x) => x.textContent.includes('Reply now'))
        .click(),
    );
    await p.waitForTimeout(400);
    while (i < 36) await f(s);
    boxes.accept = await box(p.getByText('Joyfully accept'));
    await p.evaluate(() => document.activeElement?.blur());
    await p.getByText('Joyfully accept').click({ force: true });
    while (i < 56) await f(s);
    boxes.more = await box(p.getByRole('button', { name: 'One guest more' }));
    await p.getByRole('button', { name: 'One guest more' }).click({ force: true });
    while (i < 70) await f(s);
    boxes.send = await box(p.getByRole('dialog').getByRole('button', { name: 'Send reply' }));
    await p.getByRole('dialog').getByRole('button', { name: 'Send reply' }).click({ force: true });
    await p.waitForTimeout(500);
    while (i < 150) await f(s);
  },
};
(async () => {
  const b = await chromium.launch();
  await Promise.all(
    Object.entries(jobs)
      .filter(([k]) => !want.length || want.includes(k))
      .map(async ([k, run]) => {
        try {
          await run(b);
          console.log(k, 'ok');
        } catch (e) {
          console.log('FAILED', k, e.message.slice(0, 400));
          process.exitCode = 1;
        }
      }),
  );
  const file = path.join(OUT, 'ui.json');
  fs.writeFileSync(
    file,
    JSON.stringify(
      { ...(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {}), ...boxes },
      null,
      1,
    ),
  );
  console.log(JSON.stringify(boxes));
  await b.close();
})();
