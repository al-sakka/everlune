import { expect, test, type Page } from '@playwright/test';
import { previewUrl, TEMPLATES, trackErrors } from './helpers';

/**
 * The invitation on weak devices: only the scenes around the guest are alive, slow phones get the
 * light rendering from the first paint, and a slow connection never closes an opened page.
 */

const pretendDevice = (page: Page, deviceMemory: number, hardwareConcurrency: number) =>
  page.addInitScript(
    (device) => {
      for (const [key, value] of Object.entries(device)) {
        Object.defineProperty(navigator, key, { get: () => value });
      }
    },
    { deviceMemory, hardwareConcurrency },
  );

const isLite = (page: Page) =>
  page.evaluate(() => document.documentElement.hasAttribute('data-sw-lite'));

/** Decorations and lens parts that move, or anything of the invitation that is filtered. */
const flourishes = (page: Page) =>
  page.evaluate(() => ({
    ambient: [...document.querySelectorAll('.sw-world [data-sw-decor], [data-sw-lens] i')].filter(
      (element) => element.getAnimations().length > 0,
    ).length,
    filtered: [...document.querySelectorAll('.sw-set, .sw-layer, .sw-layer *')].filter(
      (element) => getComputedStyle(element).filter !== 'none',
    ).length,
  }));

const scrollToScene = async (page: Page, index: number) => {
  await page.evaluate((index) => {
    const scene = document.querySelectorAll<HTMLElement>('.sw-scene')[index];
    const stage = document.querySelector<HTMLElement>('.sw-stage');
    const top = Number(scene?.dataset['swRest']) * (stage?.clientHeight ?? 0);
    window.scrollTo({ top, behavior: 'instant' });
  }, index);
};

for (const template of TEMPLATES) {
  test(`${template}: a phone with little memory gets the light rendering, complete`, async ({
    page,
  }) => {
    await pretendDevice(page, 2, 4);
    await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
    expect(await isLite(page)).toBe(true);
    expect(await flourishes(page)).toEqual({ ambient: 0, filtered: 0 });
    // The same cinematic presentation, not a reduced one.
    await expect(page.locator('.sw-stage')).toHaveCSS('position', 'sticky');
    await page.evaluate(() => {
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    });
    await expect(page.getByRole('button', { name: 'Reply now' })).toBeInViewport({ ratio: 1 });
  });
}

for (const template of TEMPLATES) {
  test(`${template}: on a weak phone each step plays off the main thread and lands on its stop`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await pretendDevice(page, 4, 8);
    await page.goto(previewUrl(template, 'ar-classic'), { waitUntil: 'networkidle' });
    const at = () => page.evaluate(() => Math.round(window.scrollY));
    /** Animations started by script: a timed glide in progress. */
    const playing = () =>
      page.evaluate(
        () =>
          document.getAnimations().filter((animation) => !(animation instanceof CSSAnimation))
            .length,
      );
    const step = async (name: 'ArrowDown' | 'ArrowUp') => {
      const before = await at();
      await page.keyboard.press(name);
      await expect.poll(playing).toBeGreaterThan(0);
      // The page itself waits for the end of the glide.
      expect(await at()).toBe(before);
      await expect.poll(playing).toBe(0);
      return at();
    };
    const first = await step('ArrowDown');
    const second = await step('ArrowDown');
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
    expect(await step('ArrowUp')).toBe(first);
    // Nothing of the glide is left behind: the scroll drives the scenes again.
    expect(await page.locator('.sw-world [style*="animation"]').count()).toBe(0);
    expect(errors).toEqual([]);
  });
}

test('a capable device keeps every effect', async ({ page }) => {
  await pretendDevice(page, 8, 8);
  await page.goto(previewUrl('floral', 'en-classic'), { waitUntil: 'networkidle' });
  expect(await isLite(page)).toBe(false);
  expect((await flourishes(page)).ambient).toBeGreaterThan(0);
});

test('only the scenes around the guest are awake, and far ones stay readable', async ({ page }) => {
  await page.goto(previewUrl('floral', 'en-classic'), { waitUntil: 'networkidle' });
  const asleep = () =>
    page
      .locator('.sw-scene')
      .evaluateAll((scenes) => scenes.map((scene) => scene.hasAttribute('data-sw-asleep')));
  const start = await asleep();
  expect(start[0]).toBe(false);
  expect(start.at(-1)).toBe(true);
  // Asleep is not hidden: assistive technology still finds the last scene's button.
  await expect(page.getByRole('button', { name: 'Reply now' })).toHaveCount(1);

  for (let index = 1; index < start.length; index++) {
    await scrollToScene(page, index);
    await expect.poll(async () => (await asleep())[index]).toBe(false);
  }
  await expect.poll(async () => (await asleep())[0]).toBe(true);
});

test.describe('on a very slow connection', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('an opening that arrives after the page was revealed does not cover it', async ({
    page,
  }) => {
    await page.route('**/_next/static/chunks/*.js*', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 7500));
      await route.continue();
    });
    await page.goto(previewUrl('floral', 'en-classic'), { waitUntil: 'commit' });
    await expect(page.locator('.sw-world')).toBeVisible({ timeout: 9000 });
    // The music button means the opening's script has arrived and run.
    await expect(page.locator('[data-music]')).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.locator('.sw-world')).toBeVisible();
  });
});
