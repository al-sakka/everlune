import AxeBuilder from '@axe-core/playwright';
import { SAMPLES } from '@everlune/fixtures';
import type { Page } from '@playwright/test';

export const TEMPLATES = [
  'floral',
  'celestial',
  'deco',
  'andalus',
  'pearl',
  'voyage',
  'dunes',
] as const;

export const publicSamples = SAMPLES.map((sample) => ({
  id: sample.id,
  slug: sample.invitation.id,
  locale: sample.invitation.locale,
  dir: sample.invitation.locale === 'ar' ? 'rtl' : 'ltr',
}));

export const previewUrl = (template: string, sample: string) => `/preview/${template}/${sample}`;

/** Collects console errors and uncaught exceptions for the lifetime of a page. */
export const trackErrors = (page: Page): string[] => {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

export const hasHorizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);

/**
 * Waits for the page's one-off animations (entrance fades, transitions) to finish, so an audit
 * measures the colours a reader actually sees rather than a frame in the middle of a fade.
 * Looping animations (spinners, scroll-linked effects) are left running.
 */
export const settleAnimations = (page: Page) =>
  page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((animation) => {
          const timing = animation.effect?.getComputedTiming();
          return (
            animation.timeline === document.timeline &&
            timing?.iterations !== Infinity &&
            animation.playState === 'running'
          );
        })
        .map((animation) => animation.finished.catch(() => undefined)),
    ),
  );

/**
 * Scrolls the invitation until its RSVP button is on screen and can be tapped. Scenes are pinned
 * and revealed by scroll position, so Playwright's own scroll-into-view cannot reach it.
 */
export const revealRsvpButton = async (page: Page, name: string | RegExp = 'Reply now') => {
  const button = page.getByRole('button', { name });
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let top = 0; top < height; top += 150) {
    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'instant' });
    }, top);
    await page.waitForTimeout(50);
    const tappable = await button.evaluate((element) => {
      const box = element.getBoundingClientRect();
      if (box.top < 0 || box.bottom > window.innerHeight || box.width === 0) return false;
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit?.closest('button') === element;
    });
    if (tappable) {
      // Let the scene finish settling before tapping.
      await page.waitForTimeout(600);
      return button;
    }
  }
  throw new Error('The RSVP button never came on screen');
};

/** WCAG 2.1 AA violations on the page as it stands, one line each. */
export const audit = async (page: Page): Promise<string[]> => {
  await page.evaluate(() => document.fonts.ready);
  await settleAnimations(page);
  const { violations } = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    // Paymob's own payment form is a third-party widget.
    .exclude('#paymob-pixel')
    .analyze();
  return violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`);
};

/** Make the browser report this much memory (GB) and this many cores. */
export const pretendDevice = (page: Page, deviceMemory: number, hardwareConcurrency: number) =>
  page.addInitScript(
    (device) => {
      for (const [key, value] of Object.entries(device)) {
        Object.defineProperty(navigator, key, { get: () => value });
      }
    },
    { deviceMemory, hardwareConcurrency },
  );
