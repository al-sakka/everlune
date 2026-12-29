import { expect, test, type Page } from '@playwright/test';
import { previewUrl, TEMPLATES } from './helpers';

/**
 * Network budgets for the initial load of an invitation (no scrolling), measured on the
 * production build. Budgets are compressed transfer sizes. They are deliberately tight:
 * a regression should fail CI, not be discovered in the field.
 *
 * Calibrated from measured values (see docs/PERFORMANCE.md) with headroom for normal churn.
 */
const BUDGET = {
  /** The HTML document, which also carries the template's inlined CSS. */
  documentKb: 40,
  scriptKb: 150,
  stylesheetKb: 20,
  /**
   * Fonts by script. Arabic faces carry far larger glyph sets (measured: Amiri Regular's Arabic
   * subset is 106 KB vs ~20 KB for a Latin face), so one shared number would be either useless
   * for Latin or unattainable for Arabic.
   */
  fontKb: { latin: 160, arabic: 240 },
  /** Images requested before any scrolling (hero + anything near the fold). */
  initialImageKb: 260,
  requests: 30,
};

const SCENARIOS = ['en-minimal', 'en-classic', 'ar-classic', 'en-gallery'] as const;

interface Measurement {
  documentKb: number;
  scriptKb: number;
  stylesheetKb: number;
  fontKb: number;
  imageKb: number;
  requests: number;
  thirdParty: string[];
  stylesheets: string[];
}

const measure = async (page: Page, url: string): Promise<Measurement> => {
  const entries: { url: string; type: string; bytes: number }[] = [];
  page.on('requestfinished', async (request) => {
    const sizes = await request.sizes().catch(() => undefined);
    entries.push({
      url: request.url(),
      type: request.resourceType(),
      bytes: sizes?.responseBodySize ?? 0,
    });
  });
  // Phones with few cores also load the code for weak devices: measure those, the heaviest case,
  // whatever machine runs the test.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'hardwareConcurrency', { get: () => 4 });
  });
  await page.goto(url, { waitUntil: 'networkidle' });
  const origin = new URL(page.url()).origin;
  const kb = (type: string) =>
    Math.round(entries.filter((e) => e.type === type).reduce((sum, e) => sum + e.bytes, 0) / 1024);
  return {
    documentKb: kb('document'),
    scriptKb: kb('script'),
    stylesheetKb: kb('stylesheet'),
    fontKb: kb('font'),
    imageKb: kb('image'),
    requests: entries.length,
    thirdParty: entries
      .filter((e) => !e.url.startsWith(origin) && !e.url.startsWith('data:'))
      .map((e) => e.url),
    stylesheets: entries.filter((e) => e.type === 'stylesheet').map((e) => e.url),
  };
};

test.describe('performance budgets', () => {
  test.skip(
    ({ browserName }) => browserName !== 'chromium',
    'transfer sizes are measured in Chromium',
  );

  for (const template of TEMPLATES) {
    for (const sample of SCENARIOS) {
      test(`${template} / ${sample} stays within budget`, async ({ page }, testInfo) => {
        const m = await measure(page, previewUrl(template, sample));
        await testInfo.attach('measurement', {
          body: JSON.stringify(m, null, 2),
          contentType: 'application/json',
        });

        expect(m.thirdParty, 'no third-party requests').toEqual([]);
        expect(m.documentKb, 'HTML (KB, compressed)').toBeLessThanOrEqual(BUDGET.documentKb);
        expect(m.scriptKb, 'JavaScript (KB, compressed)').toBeLessThanOrEqual(BUDGET.scriptKb);
        expect(m.stylesheetKb, 'CSS (KB, compressed)').toBeLessThanOrEqual(BUDGET.stylesheetKb);
        const script = sample.startsWith('ar-') ? 'arabic' : 'latin';
        expect(m.fontKb, `fonts (KB, ${script})`).toBeLessThanOrEqual(BUDGET.fontKb[script]);
        expect(m.imageKb, 'images before scrolling (KB)').toBeLessThanOrEqual(
          BUDGET.initialImageKb,
        );
        expect(m.requests, 'request count').toBeLessThanOrEqual(BUDGET.requests);
      });
    }
  }

  test('only the rendered template ships its styles', async ({ page }) => {
    // Template CSS is inlined by the template itself (see TemplateStylesheet); linked
    // stylesheets must be the shared ones only, identical on every template's page.
    const linked = new Map<string, string[]>();
    for (const template of TEMPLATES) {
      const m = await measure(page, previewUrl(template, 'en-classic'));
      linked.set(template, m.stylesheets.map((url) => new URL(url).pathname).sort());
      const inline = await page
        .locator('head style[data-precedence="everlune-template"]')
        .evaluateAll((nodes) =>
          nodes.flatMap((node) => (node.getAttribute('data-href') ?? '').split(' ')),
        );
      // React merges styles of one precedence into one element: the template's own stylesheet
      // plus, for scroll-world templates, the shared engine stylesheet.
      const own = inline.filter((id) => !id.startsWith('everlune-scroll-world-'));
      expect(own, `${template} inlines exactly its own stylesheet`).toHaveLength(1);
      expect(own[0]).toMatch(new RegExp(`^everlune-${template}-[0-9a-f]{10}$`));
      expect(inline.length - own.length).toBeLessThanOrEqual(1);
    }
    const [first, ...rest] = [...linked.values()];
    for (const sheets of rest) expect(sheets).toEqual(first);
  });
});
