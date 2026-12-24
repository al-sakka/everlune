import { SAMPLES } from '@everlune/fixtures';
import type { Page } from '@playwright/test';

export const TEMPLATES = ['minimalist', 'luxury', 'floral'] as const;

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
