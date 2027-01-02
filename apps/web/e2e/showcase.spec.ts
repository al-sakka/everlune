import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page, type Route } from '@playwright/test';
import {
  hasHorizontalOverflow,
  pretendDevice,
  settleAnimations,
  trackErrors,
  TEMPLATES,
} from './helpers';

/** Position as a fraction of the scroll world, the unit the switcher preserves. */
const worldProgress = (page: Page) =>
  page.evaluate(() => {
    const world = document.querySelector<HTMLElement>('.sw-world');
    if (!world) throw new Error('no scroll world');
    const top = world.getBoundingClientRect().top + window.scrollY;
    return (window.scrollY - top) / (world.offsetHeight - window.innerHeight);
  });

const scrollToWorldFraction = (page: Page, fraction: number) =>
  page.evaluate((f) => {
    const world = document.querySelector<HTMLElement>('.sw-world');
    if (!world) throw new Error('no scroll world');
    const top = world.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({
      top: top + f * (world.offsetHeight - window.innerHeight),
      behavior: 'instant',
    });
  }, fraction);

const switcher = (page: Page) => page.getByRole('navigation', { name: 'Choose light or dark' });

/**
 * Loads a template example and opens its envelope (shown on every load of an example), as a
 * visitor would. e2e/opening.spec.ts covers the envelope itself.
 */
const openExample = async (page: Page, url: string) => {
  await page.goto(url);
  const envelope = page.getByRole('dialog');
  await expect(envelope).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(envelope).toHaveCount(0, { timeout: 8000 });
};

const audit = async (page: Page, url: string) => {
  if (url.startsWith('/showcase/')) await openExample(page, url);
  else await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  await settleAnimations(page);
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations.map(
    (v) => `${url} ${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`,
  );
};

test.describe('homepage', () => {
  test('says what Everlune is, with the price and a call to action above the fold', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your wedding invitation, scene by scene.',
    );
    const create = page.getByRole('link', { name: /Make your invitation · 199 EGP/ }).first();
    await expect(create).toBeInViewport();
    await expect(page.getByRole('link', { name: 'Open a sample invitation' })).toHaveAttribute(
      'href',
      '/showcase/floral',
    );
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the phone plays the real invitation, recorded from the envelope to RSVP', async ({
    page,
    request,
  }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    const video = page.locator('video[src^="/showcase-photos/previews/floral-tour-v3.mp4"]');
    // Inline, silent and looping: what iPhones need to play it in the page by themselves.
    await expect(video).toHaveAttribute('playsinline', '');
    await expect(video).toHaveAttribute('loop', '');
    expect(await video.evaluate((el: HTMLVideoElement) => el.muted)).toBe(true);
    await expect(video).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    // It starts as the envelope opens, not on the still rest before it.
    const played = await video.evaluate((el: HTMLVideoElement) => el.played.start(0));
    expect(played).toBeGreaterThan(1.5);
    expect(played).toBeLessThan(2);
    await expect
      .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime), { timeout: 10_000 })
      .toBeGreaterThan(3);
    // Safari asks for byte ranges before it plays a video.
    const range = await request.get('/showcase-photos/previews/floral-tour-v3.mp4', {
      headers: { Range: 'bytes=0-1' },
    });
    expect(range.status()).toBe(206);
    expect(range.headers()['content-range']).toMatch(/^bytes 0-1\/\d+$/);
    expect((await range.body()).length).toBe(2);
    expect(errors).toEqual([]);
  });

  test('arrows under the phone turn through every mood, downloading only the one shown', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    const videos = new Set<string>();
    page.on('request', (request) => {
      const tour = /previews\/([a-z]+)-tour/.exec(request.url())?.[1];
      if (tour) videos.add(tour);
    });
    await page.goto('/');
    const phone = page.getByRole('group', { name: 'Invitation preview' });
    const name = phone.locator('[aria-live]');
    const next = phone.getByRole('button', { name: 'Next design' });
    await expect(name).toHaveText('Floral');
    await expect(phone.locator('video[data-ready]')).toHaveCount(1, { timeout: 15_000 });
    expect([...videos]).toEqual(['floral']);
    const first = await phone.locator('video').elementHandle();
    for (const template of [...TEMPLATES.slice(1), 'floral']) {
      await next.click();
      await expect(name).toHaveText(new RegExp(`^${template}$`, 'i'));
      // The previous mood leaves once the new one has faded in, and the new one plays.
      await expect(phone.locator('video')).toHaveCount(1);
      await expect(phone.locator(`video[src*="/${template}-tour-"]`)).toHaveAttribute(
        'data-ready',
        'true',
        { timeout: 15_000 },
      );
    }
    // A replaced video lets go of its download, which would hold up the site's other requests.
    expect(await first.evaluate((el) => (el as HTMLVideoElement).networkState)).toBe(0);
    // Backwards from the first is the last, and quick taps land on the right mood.
    const previous = phone.getByRole('button', { name: 'Previous design' });
    await previous.click();
    await previous.click();
    await previous.click();
    await expect(name).toHaveText(new RegExp(`^${TEMPLATES.at(-3) ?? ''}$`, 'i'));
    await expect(phone.locator('video')).toHaveCount(1);
    expect(errors).toEqual([]);
  });

  test('visitors who prefer reduced motion get a still poster, not a moving frame', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForTimeout(3000);
    await expect(page.locator('video')).toHaveCount(0);
    const poster = page.getByAltText(/example invitation for Layla and Omar/);
    await expect(poster).toBeVisible();
    await page.getByRole('button', { name: 'Next design' }).click();
    await expect(poster).toHaveCount(1);
    await expect(poster).toHaveAttribute('alt', /^Celestial/);
    await context.close();
  });

  test('the film loads with the page, plays silently by itself, and starts over with sound when pressed', async ({
    page,
    request,
  }, testInfo) => {
    const errors = trackErrors(page);
    await pretendDevice(page, 8, 8);
    const asked: string[] = [];
    page.on('request', (r) => {
      if (/\/film\/.*\.mp4/.test(r.url())) asked.push(new URL(r.url()).pathname);
    });
    await page.goto('/');
    // Nobody has to scroll to it first.
    await expect.poll(() => asked.length, { timeout: 15_000 }).toBeGreaterThan(0);

    const film = page.locator('[data-film]');
    const video = film.locator('video');
    await film.scrollIntoViewIfNeeded();
    await expect(video).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    const file = `/showcase-photos/film/everlune-v2-${testInfo.project.name === 'mobile' ? '720' : '1080'}.mp4`;
    expect([...new Set(asked)]).toEqual([file]);
    const state = () =>
      video.evaluate((el: HTMLVideoElement) => ({
        muted: el.muted,
        loop: el.loop,
        paused: el.paused,
        controls: el.controls,
      }));
    expect(await state()).toEqual({ muted: true, loop: true, paused: false, controls: false });

    await expect(film.getByRole('button')).toHaveCount(1);

    await video.evaluate((el: HTMLVideoElement) => {
      el.currentTime = 20;
    });
    // Anywhere on the film, not only on the circle.
    await film
      .getByRole('button', { name: 'Play the film with sound' })
      .click({ position: { x: 30, y: 30 } });
    await expect.poll(state).toEqual({ muted: false, loop: false, paused: false, controls: true });
    expect(await video.evaluate((el: HTMLVideoElement) => el.currentTime)).toBeLessThan(5);
    await expect(film.getByRole('button')).toHaveCount(0);

    // It never talks from off the screen.
    await page.locator('#pricing').scrollIntoViewIfNeeded();
    await expect.poll(async () => (await state()).paused).toBe(true);

    const captions = await request.get('/film/everlune-v2.en.vtt');
    expect(await captions.text()).toMatch(/^WEBVTT/);
    expect(errors).toEqual([]);
  });

  for (const [who, reducedMotion, memory] of [
    ['with reduced motion', 'reduce', 8],
    ['on a weak device', 'no-preference', 4],
  ] as const) {
    test(`${who} the film is a still until it is pressed`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion });
      await pretendDevice(page, memory, 8);
      await page.goto('/');
      const film = page.locator('[data-film]');
      await film.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1000);
      await expect(film.locator('video')).toHaveCount(0);
      await film.getByRole('button', { name: 'Play the film with sound' }).click();
      await expect
        .poll(() => film.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime), {
          timeout: 15_000,
        })
        .toBeGreaterThan(0.3);
    });
  }

  for (const [when, memory] of [
    ['while it plays silently', 8],
    ['before it has loaded', 4],
  ] as const) {
    test(`a tap starts the film with sound at once, ${when}`, async ({ page }) => {
      await pretendDevice(page, memory, 8);
      await page.goto('/');
      const film = page.locator('[data-film]');
      await film.scrollIntoViewIfNeeded();
      if (memory === 8) {
        await expect(film.locator('video')).toHaveAttribute('data-ready', 'true', {
          timeout: 15_000,
        });
      }
      // Safari on iPhone refuses sound started after the tap, even a moment later. Everything here
      // is one task, so a film started by an effect or a promise would not have asked yet.
      const asked = await film.evaluate((element) => {
        const calls: boolean[] = [];
        // eslint-disable-next-line @typescript-eslint/unbound-method -- called on its video below
        const play = HTMLMediaElement.prototype.play;
        HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
          calls.push(!this.muted && this.src !== '');
          return play.call(this);
        };
        element.querySelector('button')?.click();
        HTMLMediaElement.prototype.play = play;
        return calls;
      });
      expect(asked).toEqual([true]);
    });
  }

  test('a pressed film shows its controls while it loads, and can be tried again if it fails', async ({
    page,
  }) => {
    await pretendDevice(page, 4, 8);
    const held: Route[] = [];
    let failing = false;
    await page.route(/\/film\/.*\.mp4/, async (route) => {
      if (failing) await route.abort();
      else held.push(route);
    });
    await page.goto('/');
    const film = page.locator('[data-film]');
    const play = film.getByRole('button', { name: 'Play the film with sound' });
    await play.click();
    await expect(film.locator('video')).toHaveCSS('opacity', '1');
    await expect(play).toHaveCount(0);
    await expect.poll(() => held.length).toBeGreaterThan(0);
    failing = true;
    for (const route of held) await route.abort();
    await expect(play).toBeVisible();
    await page.unroute(/\/film\/.*\.mp4/);
    await play.click();
    await expect
      .poll(() => film.locator('video').evaluate((el: HTMLVideoElement) => el.currentTime), {
        timeout: 15_000,
      })
      .toBeGreaterThan(0.3);
  });

  for (const [how, fails] of [
    ['whose stream breaks once', 1],
    ['that cannot be streamed', Infinity],
  ] as const) {
    test(`a pressed film ${how} still plays, without another press`, async ({ page }) => {
      const refused: string[] = [];
      page.on('console', (message) => {
        if (message.text().includes('Content Security Policy')) refused.push(message.text());
      });
      await pretendDevice(page, 4, 8);
      // Only the video player fails; an ordinary request works.
      let streamed = 0;
      await page.route(/\/film\/.*\.mp4/, async (route) => {
        if (route.request().resourceType() === 'media' && (streamed += 1) <= fails) {
          await route.abort();
        } else await route.continue();
      });
      await page.goto('/');
      const film = page.locator('[data-film]');
      const play = film.getByRole('button', { name: 'Play the film with sound' });
      const video = film.locator('video');
      await play.click();
      await expect
        .poll(() => video.evaluate((el: HTMLVideoElement) => el.currentTime), { timeout: 30_000 })
        .toBeGreaterThan(0.3);
      expect(
        await video.evaluate((el: HTMLVideoElement) => ({
          whole: el.src.startsWith('blob:'),
          muted: el.muted,
          paused: el.paused,
        })),
      ).toEqual({ whole: fails > 1, muted: false, paused: false });
      await expect(play).toHaveCount(0);
      expect(refused).toEqual([]);
    });
  }

  test('shows the childhood photos and the portrait made from them', async ({ page }) => {
    await page.goto('/');
    const portrait = page.locator('#portrait');
    await portrait.scrollIntoViewIfNeeded();
    await expect(portrait.getByRole('img')).toHaveCount(3);
    await expect(portrait.getByText('Their portrait, made with AI')).toBeVisible();
  });

  test('on phones the designs are one row to swipe; on wide screens all are in view', async ({
    page,
    isMobile,
  }) => {
    await page.goto('/');
    const row = page.locator('#templates ul');
    const swipes = await row.evaluate((list) => list.scrollWidth > list.clientWidth + 1);
    expect(swipes).toBe(isMobile);
    expect(await hasHorizontalOverflow(page)).toBe(false);
  });

  test('light and dark cards open each full example', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('#templates a');
    await expect(cards).toHaveCount(TEMPLATES.length * 2);
    for (const template of TEMPLATES) {
      await expect(page.locator(`#templates a[href="/showcase/${template}"]`)).toHaveCount(1);
      await expect(page.locator(`#templates a[href="/showcase/${template}-dark"]`)).toHaveCount(1);
    }
    await page.locator('#templates a[href="/showcase/floral-dark"]').click();
    await expect(page).toHaveURL(/\/showcase\/floral-dark$/);
    await expect(page.locator('[data-template="floral"] .sw-world')).toHaveCount(1);
  });

  test('pricing is on the page', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#pricing')).toContainText('199');
    await expect(page.locator('#pricing')).toContainText('EGP');
  });

  test('on phones a compact call to action follows the visitor past the hero', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile', 'phone-only control');
    await page.goto('/');
    const sticky = page.locator('[data-sticky-cta]').getByRole('link', {
      name: 'Make your invitation · 199 EGP',
    });
    await expect(sticky).toBeHidden();
    await page.locator('#how').scrollIntoViewIfNeeded();
    await expect(sticky).toBeVisible();
    await expect(sticky).toHaveAttribute('href', '/create');
    // It steps aside at the final call to action, which has its own button.
    await page.locator('[data-landing-end]').scrollIntoViewIfNeeded();
    await expect(sticky).toBeHidden();
  });
});

for (const home of ['/', '/ar']) {
  test(`${home}: the whole card of a design opens its example`, async ({ page }) => {
    await page.goto(home);
    const title = page.locator('#templates li').first().getByRole('heading');
    await title.scrollIntoViewIfNeeded();
    // The link lies over the card, and a real press lasts a moment.
    await title.hover({ force: true });
    await page.mouse.down();
    await page.waitForTimeout(150);
    await page.mouse.up();
    await expect(page).toHaveURL(/\/showcase\/floral$/);
  });
}

test('Back leaves an example for the homepage, whatever was switched on it', async ({ page }) => {
  await page.goto('/');
  await page.locator('#templates a[href$="/showcase/floral"]').click();
  await expect(page).toHaveURL(/\/showcase\/floral$/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 8000 });

  const mood = (id: string) => page.locator(`nav a[href$="/showcase/${id}"]`);
  await mood('floral-dark').click();
  await expect(page).toHaveURL(/\/showcase\/floral-dark$/);
  await expect(mood('floral-dark')).toHaveAttribute('aria-current', 'page');
  await mood('floral').click();
  await expect(page).toHaveURL(/\/showcase\/floral$/);
  await expect(mood('floral')).toHaveAttribute('aria-current', 'page');
  await page.locator('nav [data-language-switch]').click();
  await expect(page).toHaveURL(/\/ar\/showcase\/floral$/);
  await expect(page.locator('html')).not.toHaveAttribute('data-language-turn');

  await page.goBack();
  await expect(page).toHaveURL(/\/ar$/);
  await expect(page.locator('#templates')).toBeVisible();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test.describe('template examples', () => {
  test('each example is a live invitation with the childhood-to-wedding story', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openExample(page, '/showcase/floral');
    await expect(page.locator('[data-template="floral"] .sw-world')).toHaveCount(1);
    for (const alt of [
      'Layla as a little girl in a polka-dot dress',
      'Omar as a little boy playing in autumn leaves',
      'Layla and Omar in wedding clothes at sunset',
    ]) {
      await expect(page.getByAltText(alt)).toHaveCount(1);
    }
    await expect(switcher(page).getByRole('link', { name: 'Light' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    await expect(page.getByRole('link', { name: /Choose this design/ })).toHaveAttribute(
      'href',
      '/create?template=floral',
    );
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the story opens with the couple as children, the story told beneath the photo', async ({
    page,
  }, testInfo) => {
    await openExample(page, '/showcase/floral');
    const photo = page.getByAltText(
      'Layla and Omar as children, sitting side by side on a garden bench',
    );
    await expect(photo).toHaveCount(1);
    // Scroll to the story's rest point, where the photo and the first paragraph are on stage.
    await page.evaluate(() => {
      const world = document.querySelector<HTMLElement>('.sw-world');
      const stage = world?.querySelector<HTMLElement>('.sw-stage');
      const story = document.querySelector<HTMLElement>('[data-sw-scene="story"]');
      if (!world || !stage || !story) throw new Error('no story');
      const top = world.getBoundingClientRect().top + window.scrollY;
      const rest = Number(story.dataset['swRest']);
      window.scrollTo({ top: top + rest * stage.clientHeight, behavior: 'instant' });
    });
    const print = page.locator('[data-sw-scene="story"] [data-sw-layer^="childhood"]');
    const text = page.locator('[data-sw-scene="story"] [data-sw-layer^="para-under"]').first();
    await expect(text).toContainText('We grew up a few streets apart');
    await expect
      .poll(() =>
        print.evaluate((el) => Number(getComputedStyle(el.querySelector('.sw-in') ?? el).opacity)),
      )
      .toBeGreaterThan(0.95);
    const [a, b] = await Promise.all([print.boundingBox(), text.boundingBox()]);
    if (!a || !b) throw new Error('not laid out');
    const viewport = page.viewportSize();
    expect(a.y).toBeGreaterThanOrEqual(0);
    if (testInfo.project.name === 'mobile') {
      // Phones: the story is set beneath the print.
      expect(b.y).toBeGreaterThanOrEqual(a.y + a.height - 1);
      expect(b.y + b.height).toBeLessThanOrEqual(viewport?.height ?? Infinity);
    } else {
      // Wider screens: beside it.
      expect(b.x).toBeGreaterThanOrEqual(a.x + a.width - 1);
    }

    // At the first moment's stop the childhood print has left: no print is stacked behind it.
    await page.evaluate((portrait) => {
      const world = document.querySelector<HTMLElement>('.sw-world');
      const stage = world?.querySelector<HTMLElement>('.sw-stage');
      const snap = document.querySelector<HTMLElement>(
        '[data-sw-scene="story"] [data-sw-layer="snap"][data-sw-at]',
      );
      if (!world || !stage || !snap) throw new Error('no moment print');
      const at = Number((snap.dataset['swAt'] ?? '').split(' ')[portrait ? 1 : 0]);
      const top = world.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + at * stage.clientHeight, behavior: 'instant' });
    }, testInfo.project.name === 'mobile');
    const seen = (el: Element) => {
      let opacity = 1;
      for (let node: Element | null = el; node; node = node.parentElement) {
        opacity *= Number(getComputedStyle(node).opacity);
      }
      return opacity;
    };
    await expect
      .poll(() =>
        page.locator('[data-sw-scene="story"] [data-sw-layer="snap"] img').first().evaluate(seen),
      )
      .toBeGreaterThan(0.95);
    expect(await photo.evaluate(seen)).toBeLessThan(0.02);
  });

  test('switching between light and dark keeps the visitor at the same point in the story', async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await openExample(page, '/showcase/floral');
    const lightBackground = await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
    await scrollToWorldFraction(page, 0.4);
    await switcher(page).getByRole('link', { name: 'Dark' }).click();
    await expect(page).toHaveURL(/\/showcase\/floral-dark$/);
    await expect(page.locator('[data-template="floral"] .sw-world')).toHaveCount(1);
    // A toggle within the same example: the envelope does not cover the story again.
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => worldProgress(page)).toBeCloseTo(0.4, 2);
    await expect(page.getByRole('link', { name: /Choose this design/ })).toHaveAttribute(
      'href',
      '/create?template=floral&mode=dark',
    );
    await expect(page.locator('meta[name="color-scheme"]')).toHaveAttribute('content', 'dark');

    // Back to light, still at the same point.
    await switcher(page).getByRole('link', { name: 'Light' }).click();
    await expect(page).toHaveURL(/\/showcase\/floral$/);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect.poll(() => worldProgress(page)).toBeCloseTo(0.4, 2);
    await switcher(page).getByRole('link', { name: 'Dark' }).click();
    await expect(page).toHaveURL(/\/showcase\/floral-dark$/);

    // The page background follows the template's palette (no mismatched overscroll).
    const background = await page.evaluate(
      () => getComputedStyle(document.documentElement).backgroundColor,
    );
    const frame = await page.evaluate(
      () =>
        getComputedStyle(document.querySelector('[data-template]') ?? document.body)
          .backgroundColor,
    );
    expect(background).not.toBe('rgba(0, 0, 0, 0)');
    expect(background).not.toBe(lightBackground);
    expect(frame === 'rgba(0, 0, 0, 0)' || frame === background).toBe(true);
    expect(errors).toEqual([]);
  });

  for (const template of TEMPLATES.filter((id) => id !== 'floral')) {
    test(`${template}: switches between its own moods and leads to its own invitation`, async ({
      page,
    }) => {
      const errors = trackErrors(page);
      await openExample(page, `/showcase/${template}`);
      await expect(page.locator(`[data-template="${template}"] .sw-world`)).toHaveCount(1);
      await expect(switcher(page).locator('li a')).toHaveCount(2);
      const use = page.getByRole('link', { name: /Choose this design/ });
      await expect(use).toHaveAttribute('href', `/create?template=${template}`);

      await scrollToWorldFraction(page, 0.4);
      await switcher(page).getByRole('link', { name: 'Dark' }).click();
      await expect(page).toHaveURL(new RegExp(`/showcase/${template}-dark$`));
      await expect(page.locator(`[data-template="${template}"] .sw-world`)).toHaveCount(1);
      await expect(page.getByRole('dialog')).toHaveCount(0);
      await expect.poll(() => worldProgress(page)).toBeCloseTo(0.4, 2);
      await expect(use).toHaveAttribute('href', `/create?template=${template}&mode=dark`);
      expect(errors).toEqual([]);
    });
  }

  test('the example ends on its final scene, with the call to action still at hand', async ({
    page,
  }) => {
    await openExample(page, '/showcase/floral');
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    // No closing sales section after the invitation: its own last scene is the end.
    await expect(page.getByRole('heading', { name: 'Want an invitation like this?' })).toHaveCount(
      0,
    );
    // "Choose this design" stays through every scene, RSVP included.
    await expect(page.getByRole('link', { name: /Choose this design/ })).toBeInViewport();
    await expect(switcher(page)).toBeVisible();
  });

  test('with reduced motion the example is a static, readable page', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/showcase/floral-dark');
    await expect(page.locator('.sw-stage')).toHaveCSS('position', 'relative');
    await expect(switcher(page)).toBeVisible();
    await expect(page.getByRole('link', { name: /Choose this design/ })).toHaveAttribute(
      'href',
      '/create?template=floral&mode=dark',
    );
    await context.close();
  });
});

test.describe('site pages', () => {
  test('have no WCAG 2.1 AA violations', async ({ page }) => {
    const violations: string[] = [];
    for (const url of [
      '/',
      '/showcase/floral',
      '/showcase/floral-dark',
      '/create',
      '/create?template=pearl&mode=dark',
    ]) {
      violations.push(...(await audit(page, url)));
    }
    expect(violations).toEqual([]);
  });

  test('removed templates are not offered', async ({ request }) => {
    for (const url of ['/showcase/luxury', '/showcase/minimalist', '/embed/luxury']) {
      expect((await request.get(url)).status(), url).toBe(404);
    }
  });

  test('only the embed route may be framed, and only by this site', async ({ request }) => {
    const embed = await request.get('/embed/floral');
    const home = await request.get('/');
    const embedCsp = embed.headers()['content-security-policy'];
    const homeCsp = home.headers()['content-security-policy'];
    // CSP is only sent by production builds.
    test.skip(!homeCsp, 'CSP is production-only');
    expect(embedCsp).toContain("frame-ancestors 'self'");
    expect(homeCsp).toContain("frame-ancestors 'none'");
  });

  test('an invitation ends with a link that brings guests to their discount', async ({
    page,
    context,
  }) => {
    await page.goto('/i/layla-and-omar');
    await expect(page.getByText('Made with Everlune')).toHaveCount(1);
    const link = page.getByRole('link', { name: 'Make your invitation' });
    // On the RSVP scene, at the end of the invitation.
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await expect(link).toBeInViewport({ ratio: 1 });
    const opened = context.waitForEvent('page');
    const counted = context.waitForEvent('response', (r) => r.url().endsWith('/api/track'));
    await link.click();
    const home = await opened;
    await expect(home.getByText(/Enjoy 10% off your own invitation/)).toBeVisible();
    // The same design they just saw is on the phone, and the visit is counted as a guest's.
    await expect(home.getByRole('group', { name: 'Invitation preview' })).toContainText('Floral');
    expect((await counted).status()).toBe(204);
    const cookies = new Map((await context.cookies()).map(({ name, value }) => [name, value]));
    expect(cookies.get('everlune-source')).toBe('guest');
    expect(cookies.get('everlune-code')).toBe('GUEST10');
  });

  test('a link can lead with a design', async ({ page }) => {
    await page.goto('/?mood=andalus');
    const phone = page.getByRole('group', { name: 'Invitation preview' });
    await expect(phone).toContainText('Andalus');
    await page.getByRole('button', { name: 'Next design' }).click();
    await expect(phone).toContainText('Pearl');
  });

  test('the homepage has a picture for shared links', async ({ page, request }) => {
    await page.goto('/');
    const url = await page.locator('meta[property="og:image"]').first().getAttribute('content');
    const { pathname, search } = new URL(url ?? '');
    const image = await request.get(pathname + search);
    expect(image.headers()['content-type']).toBe('image/jpeg');
  });

  test('the policies and both contacts are a tap from the homepage', async ({ page, context }) => {
    await page.goto('/');
    const footer = page.getByRole('contentinfo');
    await expect(footer.getByRole('link', { name: 'Chat on WhatsApp' })).toHaveAttribute(
      'href',
      'https://wa.me/201010406009',
    );
    await expect(footer.getByRole('link', { name: 'info@everlune.me' })).toHaveAttribute(
      'href',
      'mailto:info@everlune.me',
    );
    await expect(footer).toContainText('Cairo, Egypt');
    for (const [name, href] of [
      ['Discord', 'https://discord.gg/rScdE77Qyw'],
      ['Facebook', 'https://www.facebook.com/everlune.me'],
    ] as const) {
      await expect(footer.getByRole('link', { name })).toHaveAttribute('href', href);
    }
    await expect(page.getByRole('link', { name: 'Join the community' })).toHaveAttribute(
      'href',
      'https://discord.gg/rScdE77Qyw',
    );
    await expect(footer.getByRole('link', { name: '+201010406009' })).toHaveAttribute(
      'href',
      'tel:+201010406009',
    );
    // This browser has no email app, so on a computer the message opens in Gmail instead.
    if (test.info().project.name === 'desktop') {
      await context.route('https://mail.google.com/**', (route) =>
        route.fulfill({ body: 'Gmail' }),
      );
      const gmail = context.waitForEvent('page');
      await footer.getByRole('link', { name: 'info@everlune.me' }).click();
      const compose = new URL((await gmail).url());
      expect(compose.hostname).toBe('mail.google.com');
      expect(compose.searchParams.get('to')).toBe('info@everlune.me');
    }
    for (const name of ['Privacy', 'Terms', 'Refunds']) {
      await page.goto('/');
      await page.getByRole('contentinfo').getByRole('link', { name }).click();
      await expect(page.getByRole('heading', { level: 1, name })).toBeVisible();
      // Against the screen itself: a phone widens the viewport to fit content that overflows.
      const main = await page.getByRole('main').boundingBox();
      expect((main?.x ?? 0) + (main?.width ?? 0)).toBeLessThanOrEqual(
        page.viewportSize()?.width ?? 0,
      );
      expect(await audit(page, `/${name.toLowerCase()}`)).toEqual([]);
    }
  });

  test('the sample list lives at /samples', async ({ page }) => {
    await page.goto('/samples');
    await expect(page.getByRole('heading', { name: 'Sample invitations' })).toBeVisible();
  });
});
