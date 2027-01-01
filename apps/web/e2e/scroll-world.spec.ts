import { expect, test, type Page } from '@playwright/test';
import {
  hasHorizontalOverflow,
  previewUrl,
  settleAnimations,
  TEMPLATES,
  trackErrors,
} from './helpers';

/**
 * The cinematic scroll-world, exercised in a real browser: native scroll drives every scene,
 * each scene comes to rest fully composed, hand-overs overlap, and the static presentation
 * takes over for reduced motion.
 */

const settle = (page: Page) =>
  page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );

interface SceneInfo {
  readonly id: string;
  readonly rest: number;
}

const scenes = (page: Page): Promise<SceneInfo[]> =>
  page.locator('.sw-scene').evaluateAll((nodes) =>
    nodes.map((node) => ({
      id: (node as HTMLElement).dataset['swScene'] ?? '',
      rest: Number((node as HTMLElement).dataset['swRest']),
    })),
  );

/** Scrolls so that `screens` of the world's timeline have passed. */
const scrollToScreens = async (page: Page, screens: number) => {
  await page.evaluate((screens) => {
    const world = document.querySelector<HTMLElement>('.sw-world');
    const stage = world?.querySelector<HTMLElement>('.sw-stage');
    if (!world || !stage) return;
    const top = world.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + screens * stage.clientHeight, behavior: 'instant' });
  }, screens);
  await settle(page);
};

interface LayerState {
  readonly id: string;
  readonly alpha: number;
  readonly inside: boolean;
}

/** Effective opacity and horizontal placement of a scene's content layers (beats excluded). */
const layerStates = (page: Page, scene: string): Promise<LayerState[]> =>
  page.evaluate((scene) => {
    const root = document.querySelector(`[data-sw-scene="${scene}"]`);
    if (!root) return [];
    const opacity = (el: Element | null): number => {
      let value = 1;
      for (let node = el; node && node !== root.parentElement; node = node.parentElement) {
        value *= Number(getComputedStyle(node).opacity);
      }
      return value;
    };
    return [
      ...root.querySelectorAll<HTMLElement>('.sw-layer:not([data-sw-decor]):not([data-sw-beat])'),
    ]
      .filter((layer) => getComputedStyle(layer).display !== 'none')
      .map((layer) => {
        const box = layer.getBoundingClientRect();
        return {
          id: layer.dataset['swLayer'] ?? '',
          alpha: opacity(layer.querySelector('.sw-in > *, .sw-out > *, .sw-drift > *') ?? layer),
          inside: box.left >= -1 && box.right <= window.innerWidth + 1,
        };
      });
  }, scene);

/** Layers that are not fully opaque or stick out of the viewport. */
const unsettledLayers = async (page: Page, scene: string) =>
  (await layerStates(page, scene))
    .filter((layer) => layer.alpha < 0.99 || !layer.inside)
    .map(
      (layer) =>
        `${layer.id} (opacity ${layer.alpha.toFixed(2)}${layer.inside ? '' : ', outside'})`,
    );

/**
 * At a scene's rest point something is fully on stage, and everything visible fits the
 * viewport. (Portrait choreographies may present a scene's parts one after another, so not
 * every layer is on stage at the same moment.)
 */
const expectComposed = async (page: Page, scene: string) => {
  const states = await layerStates(page, scene);
  expect(
    states.some((layer) => layer.alpha > 0.99),
    `scene ${scene} has content on stage`,
  ).toBe(true);
  expect(
    states.filter((layer) => layer.alpha > 0.01 && !layer.inside).map((layer) => layer.id),
    `scene ${scene} fits the viewport`,
  ).toEqual([]);
};

for (const template of TEMPLATES) {
  test.describe(`${template} scroll-world`, () => {
    test('plays every scene to rest across a full scroll, without errors or overflow', async ({
      page,
    }) => {
      const errors = trackErrors(page);
      await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
      const stage = page.locator('.sw-stage');
      await expect(stage).toHaveCSS('position', 'sticky');
      const list = await scenes(page);
      expect(list.length).toBeGreaterThanOrEqual(5);
      for (const scene of list) {
        await scrollToScreens(page, scene.rest);
        await expectComposed(page, scene.id);
        expect(await hasHorizontalOverflow(page)).toBe(false);
      }
      // Native scroll reaches the end: the page is as tall as the world, nothing is locked.
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      });
      await settle(page);
      const last = list[list.length - 1];
      if (last) expect(await unsettledLayers(page, last.id)).toEqual([]);
      // The final call to action is on top and receives pointer input (no scene covers it).
      const action = page.locator(`[data-sw-scene="${last?.id ?? ''}"] a`).last();
      if ((await action.count()) > 0) {
        const hit = await action.evaluate((el) => {
          const box = el.getBoundingClientRect();
          const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
          return top === el || el.contains(top);
        });
        expect(hit).toBe(true);
      }
      expect(errors).toEqual([]);
    });

    test('at the very end, the reply button and the Everlune link both take taps', async ({
      page,
    }) => {
      await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      });
      await settle(page);
      const reply = page.getByRole('button', { name: 'Reply now' });
      const link = page.getByRole('link', { name: 'Make your invitation' });
      // Same section: both on screen at once, and nothing under the line.
      await expect(reply).toBeInViewport({ ratio: 1 });
      await expect(link).toBeInViewport({ ratio: 1 });
      await link.click({ trial: true });
      await reply.click();
      await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('a mouse press on the reply button leaves the page where it is', async ({ page }) => {
      await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
      const last = (await scenes(page)).at(-1);
      // The RSVP is still arriving: before its scene comes to rest.
      await scrollToScreens(page, (last?.rest ?? 0) - 0.9);
      const before = await page.evaluate(() => window.scrollY);
      const box = await page.getByRole('button', { name: 'Reply now' }).boundingBox();
      await page.mouse.move(
        (box?.x ?? 0) + (box?.width ?? 0) / 2,
        (box?.y ?? 0) + (box?.height ?? 0) / 2,
      );
      await page.mouse.down();
      await settle(page);
      expect(await page.evaluate(() => window.scrollY)).toBe(before);
      await page.mouse.up();
      await expect(page.getByRole('dialog')).toBeVisible();
    });

    test('hand-overs overlap: the incoming scene is mid-transition while the outgoing one leaves', async ({
      page,
    }) => {
      await page.goto(previewUrl(template, 'en-classic'));
      const handover = await page.evaluate(() => {
        const shot = document.querySelector<HTMLElement>('.sw-shot[data-sw-t$="-in"]');
        if (!shot) return null;
        const style = getComputedStyle(shot);
        return {
          a: parseFloat(style.getPropertyValue('--sw-t-a')),
          b: parseFloat(style.getPropertyValue('--sw-t-b')),
          screens: parseFloat(
            getComputedStyle(document.querySelector('.sw-world')!).getPropertyValue('--sw-screens'),
          ),
        };
      });
      expect(handover).not.toBeNull();
      if (!handover) return;
      const middle = ((handover.a + handover.b) / 2 / 100) * (handover.screens - 1);
      await scrollToScreens(page, middle);
      const progress = await page.evaluate(() => {
        const shotIn = document.querySelector<HTMLElement>('.sw-shot[data-sw-t$="-in"]');
        const shotOut = document.querySelector<HTMLElement>('.sw-shot[data-sw-t$="-out"]');
        const at = (el: HTMLElement | null) =>
          el?.getAnimations()[0]?.effect?.getComputedTiming().progress ?? null;
        return { incoming: at(shotIn), outgoing: at(shotOut) };
      });
      expect(progress.incoming).toBeGreaterThan(0.2);
      expect(progress.incoming).toBeLessThan(0.8);
      expect(progress.outgoing).toBeGreaterThan(0.2);
      expect(progress.outgoing).toBeLessThan(0.8);
    });

    test('mirrors the composition for right-to-left invitations', async ({ page }) => {
      for (const [sample, dir] of [
        ['en-classic', 'ltr'],
        ['ar-classic', 'rtl'],
      ] as const) {
        await page.goto(previewUrl(template, sample));
        // The engine's direction flag mirrors cameras, offsets and clip reveals.
        const flag = await page
          .locator('.sw-world')
          .evaluate((el) => getComputedStyle(el).getPropertyValue('--sw-dir').trim());
        expect(flag).toBe(dir === 'rtl' ? '-1' : '1');
        // A content layer composed on the inline-start side of the stage.
        const target = await page.evaluate(() => {
          const portrait = window.innerWidth / window.innerHeight < 0.8;
          const key = portrait ? '--sw-px' : '--sw-lx';
          for (const layer of document.querySelectorAll<HTMLElement>(
            '.sw-layer:not([data-sw-decor]):not([data-sw-beat])',
          )) {
            const x = parseFloat(layer.style.getPropertyValue(key));
            const scene = layer.closest<HTMLElement>('[data-sw-scene]');
            if (x <= 35 && scene && getComputedStyle(layer).display !== 'none')
              return {
                id: layer.dataset['swLayer'],
                scene: scene.dataset['swScene'],
                rest: Number(scene.dataset['swRest']),
              };
          }
          return null;
        });
        // Phone compositions are centred; the direction flag above covers them.
        if (!target) continue;
        await scrollToScreens(page, target.rest);
        const center = await page
          .locator(`[data-sw-scene="${target.scene ?? ''}"] [data-sw-layer="${target.id ?? ''}"]`)
          .first()
          .evaluate((el) => {
            const box = el.getBoundingClientRect();
            return (box.left + box.right) / 2 / window.innerWidth;
          });
        if (dir === 'ltr') expect(center).toBeLessThan(0.5);
        else expect(center).toBeGreaterThan(0.5);
      }
    });

    test('scrolling is paced: each step glides to the next stop and never skips a scene', async ({
      page,
    }) => {
      await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
      const all = await scenes(page);
      const { rests, screen } = await page.evaluate(
        (rests) => {
          const world = document.querySelector<HTMLElement>('.sw-world');
          const stage = world?.querySelector<HTMLElement>('.sw-stage');
          if (!world || !stage) return { rests: [], screen: 0 };
          const top = world.getBoundingClientRect().top + window.scrollY;
          const max = document.documentElement.scrollHeight - window.innerHeight;
          return {
            rests: rests.map((rest) => Math.round(Math.min(top + rest * stage.clientHeight, max))),
            screen: stage.clientHeight,
          };
        },
        all.map((scene) => scene.rest),
      );
      // The first few scenes: every rest point must be a landing, in order.
      const goal = rests[Math.min(3, rests.length - 1)] ?? 0;
      const landings: number[] = [];
      let last = await page.evaluate(() => Math.round(window.scrollY));
      while (last < goal - 2 && landings.length < 30) {
        await page.keyboard.press('ArrowDown');
        await expect
          .poll(() => page.evaluate(() => Math.round(window.scrollY)), { timeout: 4000 })
          .toBeGreaterThan(last);
        // Settled: unchanged across two checks a moment apart.
        let previous = -1;
        let now = await page.evaluate(() => Math.round(window.scrollY));
        while (now !== previous) {
          previous = now;
          await page.waitForTimeout(250);
          now = await page.evaluate(() => Math.round(window.scrollY));
        }
        landings.push(now);
        last = now;
      }
      // Stops closer than a third of a screen are one stop (WorldSnap's MIN_GAP).
      for (const rest of rests.filter((rest) => rest > 0 && rest <= goal)) {
        expect(landings.some((y) => Math.abs(y - rest) <= screen * 0.35 + 2)).toBe(true);
      }
    });

    test('keyboard focus brings each action on stage, fully visible', async ({ page }) => {
      // The helper that scrolls to the focused element runs once the page has hydrated.
      await page.goto(previewUrl(template, 'en-classic'), { waitUntil: 'networkidle' });
      await expect(page.locator('[data-template] [data-music]')).toBeVisible();
      await settleAnimations(page);
      const total = await page.locator('[data-template] :is(a, button):visible').count();
      expect(total).toBeGreaterThan(2);
      for (let i = 0; i < total; i++) {
        await page.keyboard.press('Tab');
        await settle(page);
        const state = await page.evaluate(() => {
          const el = document.activeElement;
          if (!el?.matches('a, button')) return { tag: el?.tagName ?? null };
          let alpha = 1;
          for (let node: Element | null = el; node; node = node.parentElement) {
            alpha *= Number(getComputedStyle(node).opacity);
          }
          const box = el.getBoundingClientRect();
          return {
            tag: el.tagName,
            alpha,
            inView:
              box.top >= 0 &&
              box.bottom <= window.innerHeight &&
              box.left >= 0 &&
              box.right <= window.innerWidth,
          };
        });
        expect(['A', 'BUTTON']).toContain(state.tag);
        expect(state.alpha).toBeGreaterThan(0.99);
        expect(state.inView).toBe(true);
      }
    });

    test('missing photographs fall back gracefully', async ({ page }) => {
      const errors = trackErrors(page);
      await page.goto(previewUrl(template, 'ar-no-images'), { waitUntil: 'networkidle' });
      expect(await page.locator('[data-template] img').count()).toBe(0);
      // The opening titles move in on load.
      await settleAnimations(page);
      for (const scene of await scenes(page)) {
        await scrollToScreens(page, scene.rest);
        await expectComposed(page, scene.id);
      }
      expect(await hasHorizontalOverflow(page)).toBe(false);
      expect(errors).toEqual([]);
    });
  });

  test.describe(`${template} with reduced motion`, () => {
    test.use({ reducedMotion: 'reduce' });

    test('renders a static sequence of full scenes in normal flow', async ({ page }) => {
      await page.goto(previewUrl(template, 'en-classic'));
      await expect(page.locator('.sw-stage')).toHaveCSS('position', 'relative');
      const animated = await page.evaluate(
        () =>
          [...document.querySelectorAll('.sw-world *')].filter(
            (el) => el.getAnimations().length > 0,
          ).length,
      );
      expect(animated).toBe(0);
      for (const scene of await scenes(page)) {
        const section = page.locator(`[data-sw-scene="${scene.id}"]`);
        await section.scrollIntoViewIfNeeded();
        expect(await unsettledLayers(page, scene.id), `scene ${scene.id}`).toEqual([]);
      }
      expect(await hasHorizontalOverflow(page)).toBe(false);
    });
  });
}
