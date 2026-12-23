import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { hasHorizontalOverflow, trackErrors } from './helpers';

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
      'Your love story, told like a film.',
    );
    const create = page.getByRole('link', { name: /Create yours · 199 EGP/ }).first();
    await expect(create).toBeInViewport();
    await expect(page.getByRole('link', { name: 'Watch a full example' })).toHaveAttribute(
      'href',
      '/showcase/floral',
    );
    expect(await hasHorizontalOverflow(page)).toBe(false);
    expect(errors).toEqual([]);
  });

  test('the phone plays the real invitation: envelope, then scene to scene', async ({ page }) => {
    const errors = trackErrors(page);
    await page.goto('/');
    const frame = page.locator('iframe[src="/embed/floral?envelope"]');
    await expect(frame).toHaveAttribute('data-ready', 'true', { timeout: 15_000 });
    const inFrame = page.frameLocator('iframe[src="/embed/floral?envelope"]');
    // It opens with the envelope, which the phone opens itself.
    await expect(inFrame.getByRole('dialog')).toBeVisible();
    await expect(inFrame.getByRole('dialog')).toHaveCount(0, { timeout: 10_000 });
    // Then the story glides on (slowly, holding on each moment).
    const scrollOf = () =>
      frame.evaluate((el: HTMLIFrameElement) => el.contentWindow?.scrollY ?? 0);
    await expect.poll(scrollOf, { timeout: 15_000 }).toBeGreaterThan(100);
    expect(errors).toEqual([]);
  });

  test('visitors who prefer reduced motion get a still poster, not a moving frame', async ({
    browser,
  }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/');
    await page.waitForTimeout(3000);
    await expect(page.locator('iframe')).toHaveCount(0);
    await expect(page.getByAltText(/Example invitation for Layla and Omar/)).toBeVisible();
    await context.close();
  });

  test('the then-and-now slider works with the keyboard', async ({ page }) => {
    await page.goto('/');
    const slider = page.getByRole('slider', { name: 'Compare 1996 and 2027' });
    await slider.focus();
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft');
    await expect(slider).toHaveValue('48');
  });

  test('light and dark cards open each full example', async ({ page }) => {
    await page.goto('/');
    const cards = page.locator('#templates a');
    await expect(cards).toHaveCount(2);
    await expect(page.locator('#templates a[href="/showcase/floral"]')).toHaveCount(1);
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
      name: 'Create yours · 199 EGP',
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
    await expect(page.getByRole('link', { name: /Use this template/ })).toHaveAttribute(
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
    await expect(text).toContainText('Long before we met');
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
    await expect(page.getByRole('link', { name: /Use this template/ })).toHaveAttribute(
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

  test('the example ends with a call to create one', async ({ page }) => {
    await openExample(page, '/showcase/floral');
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await expect(
      page.getByRole('heading', { name: 'Want an invitation like this?' }),
    ).toBeVisible();
    // The floating controls step aside so they never cover the call to action.
    await expect(switcher(page)).toBeHidden();
    await expect(page.getByRole('link', { name: /Use this template/ })).toBeHidden();
    await expect(page.locator('[data-showcase-ending]')).toContainText('199 EGP');
    const cta = page.getByRole('link', { name: 'Create your invitation' });
    await expect(cta).toBeInViewport();
    await cta.click();
    await expect(page).toHaveURL(/\/create\?template=floral$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(
      'Your invitation is coming soon',
    );
  });

  test('with reduced motion the example is a static, readable page', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto('/showcase/floral-dark');
    await expect(page.locator('.sw-stage')).toHaveCSS('position', 'relative');
    await expect(switcher(page)).toBeVisible();
    await page.getByRole('link', { name: 'Create your invitation' }).scrollIntoViewIfNeeded();
    await expect(page.getByRole('link', { name: 'Create your invitation' })).toBeInViewport();
    await context.close();
  });
});

test.describe('site pages', () => {
  test('have no WCAG 2.1 AA violations', async ({ page }) => {
    const violations: string[] = [];
    for (const url of ['/', '/showcase/floral', '/showcase/floral-dark', '/create']) {
      violations.push(...(await audit(page, url)));
    }
    expect(violations).toEqual([]);
  });

  test('paused templates are not offered', async ({ request }) => {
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

  test('published invitations credit Everlune with a link home', async ({ page }) => {
    await page.goto('/i/layla-and-omar');
    const credit = page.getByRole('contentinfo').filter({ hasText: 'Made with' });
    await expect(credit).toContainText('Everlune');
    await expect(credit.getByRole('link', { name: 'Create yours' })).toHaveAttribute(
      'href',
      '/?utm_source=invitation',
    );
  });

  test('the sample list lives at /samples', async ({ page }) => {
    await page.goto('/samples');
    await expect(page.getByRole('heading', { name: 'Sample invitations' })).toBeVisible();
  });
});
