import { expect, test } from '@playwright/test';
import {
  hasHorizontalOverflow,
  previewUrl,
  publicSamples,
  TEMPLATES,
  trackErrors,
} from './helpers';

test.describe('public invitations', () => {
  for (const sample of publicSamples) {
    test(`${sample.id} renders with correct language, direction and layout`, async ({ page }) => {
      const errors = trackErrors(page);
      const response = await page.goto(`/i/${sample.slug}`);
      expect(response?.status()).toBe(200);

      const html = page.locator('html');
      await expect(html).toHaveAttribute('lang', sample.locale);
      await expect(html).toHaveAttribute('dir', sample.dir);
      await expect(page.locator('h1')).toHaveCount(1);
      await expect(page.locator('main')).toHaveCount(1);
      expect(await page.title()).not.toBe('');

      const direction = await page
        .locator('[data-template]')
        .evaluate((el) => getComputedStyle(el).direction);
      expect(direction).toBe(sample.dir);
      expect(await hasHorizontalOverflow(page)).toBe(false);
      expect(errors).toEqual([]);
    });
  }

  test('is served as static HTML with security headers', async ({ request }) => {
    const response = await request.get('/i/layla-and-omar');
    const headers = response.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-powered-by']).toBeUndefined();
    const body = await response.text();
    // Content is in the initial HTML — no client rendering required to display the invitation.
    expect(body).toContain('Layla');
    expect(body).toContain('noindex');
  });

  test('every catalog font variable is defined', async ({ page }) => {
    await page.goto('/i/layla-and-omar');
    const missing = await page.evaluate(() => {
      const vars = [
        'cormorant-garamond',
        'playfair-display',
        'lora',
        'jost',
        'great-vibes',
        'amiri',
        'ibm-plex-sans-arabic',
        'aref-ruqaa',
        'reem-kufi',
        'poiret-one',
        'marcellus',
        'parisienne',
        'dm-serif-display',
        'courier-prime',
        'italiana',
      ].map((id) => `--el-font-src-${id}`);
      const style = getComputedStyle(document.documentElement);
      return vars.filter((name) => style.getPropertyValue(name).trim() === '');
    });
    expect(missing).toEqual([]);
  });
});

test.describe('interactive enhancements', () => {
  test('the countdown hydrates and shows live values', async ({ page }) => {
    await page.goto('/i/layla-and-omar');
    const timer = page.getByRole('timer');
    await timer.scrollIntoViewIfNeeded();
    await expect(timer).not.toContainText('–');
    const days = await timer.locator('span').first().textContent();
    expect(Number(days?.replace(/[^\d]/g, ''))).toBeGreaterThan(0);
  });

  test('the countdown uses Arabic-Indic digits for Arabic invitations', async ({ page }) => {
    await page.goto('/i/layla-wa-omar');
    const timer = page.getByRole('timer');
    await timer.scrollIntoViewIfNeeded();
    await expect(timer).toContainText(/[٠-٩]/);
  });

  test('content is complete without JavaScript (progressive enhancement)', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/i/layla-and-omar');
    await expect(page.locator('h1')).toContainText('Layla');
    await expect(page.getByText('Saturday, June 12, 2027').first()).toBeVisible();
    await expect(page.getByRole('timer')).toContainText('–');
    await context.close();
  });

  test('the calendar link downloads an iCalendar file', async ({ page, request }) => {
    await page.goto('/i/layla-and-omar');
    const href = await page.locator('a[download][href$="calendar.ics"]').getAttribute('href');
    expect(href).toBe('/i/layla-and-omar/calendar.ics');
    const response = await request.get(href ?? '');
    expect(response.headers()['content-type']).toContain('text/calendar');
    const body = await response.text();
    expect(body).toContain('BEGIN:VEVENT');
    expect(body).toContain('DTSTART:20270612T143000Z');
  });
});

test.describe('motion', () => {
  for (const template of TEMPLATES) {
    test(`${template}: hero is fully visible from the first frame`, async ({ page }) => {
      await page.goto(previewUrl(template, 'en-classic'));
      // Entrance motion must not hide FCP/LCP candidates (it animates transform only).
      const opacities = await page
        .locator('main h1, main h1 *')
        .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).opacity));
      expect(opacities.length).toBeGreaterThan(0);
      for (const opacity of opacities) expect(opacity).toBe('1');
    });

    test(`${template}: scroll reveals settle, even at the end of the page`, async ({ page }) => {
      await page.goto(previewUrl(template, 'en-classic'));
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      });
      await page.evaluate(
        () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
      );
      // Everything scroll-driven that is on screen at the end must be at rest: fully opaque,
      // unclipped and in its composed position. (Camera planes and drift are excluded: they
      // frame the shot rather than reveal content.)
      const unsettled = await page.evaluate(() => {
        const viewport = window.innerHeight;
        const atRest = (el: Element) => {
          const style = getComputedStyle(el);
          return (
            style.opacity === '1' &&
            ['none', '0px', '0px 0px'].includes(style.translate) &&
            ['none', '1'].includes(style.scale) &&
            ['none', 'matrix(1, 0, 0, 1, 0, 0)'].includes(style.transform) &&
            (style.clipPath === 'none' || /^inset\(0(px)?\)$|circle\(75%/.test(style.clipPath))
          );
        };
        return [...document.querySelectorAll('main *')]
          .filter((el) => el.getAnimations().some((a) => a.timeline instanceof ViewTimeline))
          .filter(
            (el) => !el.matches('.sw-plane, .sw-scene, .sw-drift, .sw-shot, [data-sw-decor] *'),
          )
          .filter((el) => {
            const box = el.getBoundingClientRect();
            return box.top >= 0 && box.bottom <= viewport && box.width > 0;
          })
          .filter((el) => !atRest(el))
          .map((el) => el.className);
      });
      expect(unsettled).toEqual([]);
    });
  }
});

test.describe('right-to-left layout', () => {
  test('Arabic layouts mirror, not just align right', async ({ page }) => {
    await page.goto('/i/layla-wa-omar');
    const timer = page.getByRole('timer');
    await timer.scrollIntoViewIfNeeded();
    const units = timer.locator(':scope > *');
    const first = await units.nth(0).boundingBox();
    const second = await units.nth(1).boundingBox();
    expect(first && second).toBeTruthy();
    // In RTL the first unit (days) sits to the right of the second (hours).
    expect(first!.x).toBeGreaterThan(second!.x);
  });

  test('English layouts flow left to right', async ({ page }) => {
    await page.goto('/i/layla-and-omar');
    const timer = page.getByRole('timer');
    await timer.scrollIntoViewIfNeeded();
    const units = timer.locator(':scope > *');
    const first = await units.nth(0).boundingBox();
    const second = await units.nth(1).boundingBox();
    expect(first!.x).toBeLessThan(second!.x);
  });

  test('mixed-direction names are isolated', async ({ page }) => {
    await page.goto('/i/yasmin-and-daniel');
    await expect(page.locator('h1 bdi')).toHaveCount(2);
    await expect(page.locator('h1')).toContainText('ياسمين');
    await expect(page.locator('h1')).toContainText('Daniel');
  });
});

test.describe('images', () => {
  test('hero is prioritised, below-the-fold images are lazy and sized', async ({ page }) => {
    await page.goto('/i/layla-and-omar');
    // Customer photos; template artwork (e.g. Floral's rings) is a fixed asset served as is.
    const photos = '[data-template] img:not([src^="/templates/"])';
    const images = page.locator(photos);
    const count = await images.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i++) {
      const img = images.nth(i);
      await expect(img).toHaveAttribute('width', /\d+/);
      await expect(img).toHaveAttribute('height', /\d+/);
      await expect(img).toHaveAttribute('srcset', /\/_next\/image\?url=.*w=\d+/);
    }
    await expect(images.first()).toHaveAttribute('fetchpriority', 'high');
    await expect(images.first()).toHaveAttribute('loading', 'eager');
    await expect(page.locator(`${photos}[loading="lazy"]`)).toHaveCount(count - 1);
  });

  test('gallery images are not downloaded until they approach the viewport', async ({ page }) => {
    // Chromium's native lazy-loading distance depends on the effective connection type:
    // ~3000px when unknown (headless on localhost), 1250px on 4G. Pin 4G so the check
    // reflects what a real phone does instead of the test machine's network.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 20,
      downloadThroughput: 2_500_000,
      uploadThroughput: 2_500_000,
      connectionType: 'cellular4g',
    });
    const requested = new Set<string>();
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.pathname === '/_next/image') requested.add(url.searchParams.get('url') ?? '');
    });
    await page.goto('/i/mia-and-noah', { waitUntil: 'networkidle' });
    const effectiveType = await page.evaluate(
      () =>
        (navigator as Navigator & { connection?: { effectiveType: string } }).connection
          ?.effectiveType,
    );
    expect(effectiveType).toBe('4g');
    const galleryBefore = [...requested].filter((u) => u.includes('gallery-')).length;
    expect(galleryBefore).toBe(0);

    await page.evaluate(() => {
      window.scrollTo(0, document.body.scrollHeight);
    });
    await expect
      .poll(() => [...requested].filter((u) => u.includes('gallery-')).length)
      .toBeGreaterThan(0);
  });

  test('optimised images are served in a modern format', async ({ page, request }) => {
    await page.goto('/i/layla-and-omar');
    const src = await page.locator('[data-template] img').first().getAttribute('src');
    const response = await request.get(src ?? '', {
      headers: { accept: 'image/avif,image/webp,*/*' },
    });
    expect(['image/avif', 'image/webp']).toContain(response.headers()['content-type']);
  });
});

test.describe('error handling', () => {
  test('unknown invitations return 404', async ({ page }) => {
    const response = await page.goto('/i/does-not-exist');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toContainText('couldn’t find');
  });

  test('invalid invitations fail safely without leaking details', async ({ page }) => {
    const response = await page.goto('/i/broken-invitation');
    expect(response?.status()).toBe(500);
    const body = (await page.content()).toLowerCase();
    await expect(page.locator('h1')).toContainText('temporarily unavailable');
    for (const leak of ['event.date', 'invalid_invitation', 'javascript:', 'validation', 'stack']) {
      expect(body).not.toContain(leak);
    }
  });

  test('unmatched routes use the global 404', async ({ page }) => {
    const response = await page.goto('/no/such/page');
    expect(response?.status()).toBe(404);
    await expect(page.locator('h1')).toContainText('Page not found');
  });
});
