# Performance

Every number here was measured on the production build (`EVERLUNE_ENABLE_PREVIEW=1 next build &&
next start`). Each section says how to reproduce it, except
[Weak devices](#weak-devices), which used one-off scripts that were not kept. Nothing was tuned from assumptions. Four
first-build assumptions turned out wrong, and the fixes are listed under
[What measurement changed](#what-measurement-changed).

## Summary

| Metric (worst page across 3 templates × 4 scenarios) | Mobile (simulated slow 4G) | Desktop | "Good" threshold |
| ---------------------------------------------------- | -------------------------- | ------- | ---------------- |
| Lighthouse performance                               | 100 (all pages)            | 100     | ≥ 90             |
| Lighthouse accessibility                             | 100 (all pages)            | 100     |                  |
| Largest Contentful Paint                             | 1.13 s                     | 0.49 s  | ≤ 2.5 s          |
| Total Blocking Time                                  | 38 ms                      | 0 ms    | ≤ 200 ms         |
| Cumulative Layout Shift                              | 0.012                      | 0.027   | ≤ 0.1            |
| JavaScript (compressed; now 147–150 KB)              | 141 KB, same on every page | 141 KB  |                  |
| Server render (prepare + render, full invitation)    | 4.3–10.2 ms mean           |         |                  |

> **Note (December 2026).** The Lighthouse and server-render numbers date from when the project
> shipped three templates. Two of them (Minimalist and Luxury) are gone, and the tables below keep
> only Floral's rows. The summary row is the worst page across all three at the time. There are now
> seven templates, and the RSVP and gift sheets, openings and paced scrolling came later. Re-run
> `pnpm perf` (with `--templates`) to refresh them. The [network budgets](#network-budgets-enforced-in-ci)
> and [Weak devices](#weak-devices) are current.

These are the Scroll-World templates (phase 2). The comparison with the phase 1 baseline is in
[Scroll-World versus the phase 1 baseline](#scroll-world-versus-the-phase-1-baseline).

**Read these with care.** The server ran on localhost (TTFB ≈ 5 ms), and Lighthouse's mobile
numbers are _simulated_ throttling (Lantern), not a real phone. Real visitors add DNS, TLS, CDN
distance and device variance. The numbers are good for comparing templates and spotting
regressions. They don't predict field data: collect real-user CWV once the site is live.

## Environment

- Intel i5-12450HX (12 threads), WSL2 (Linux 6.18), Node 22.22.1
- Next.js 16.5.3 (Turbopack), React 19.3.1, Chrome 161.0.8219.4, Lighthouse 13.9.1
- Reports: `reports/performance/lighthouse-{mobile,desktop}.{json,md}`. Median-run raw reports go
  to `reports/performance/raw/` (gitignored).

## Lighthouse

```bash
EVERLUNE_ENABLE_PREVIEW=1 pnpm build && EVERLUNE_ENABLE_PREVIEW=1 pnpm start &
pnpm perf --base http://localhost:3000 --runs 3            # mobile
pnpm perf --base http://localhost:3000 --runs 3 --desktop  # desktop
```

Scenarios: **basic** = `en-minimal` (required content only, no images), **gallery** = `en-gallery`
(hero + 8 photos), **all-sections** = `en-classic` / `ar-classic` (every section, RTL for Arabic).
Each URL runs 3 times and the median performance run is reported.

### Mobile (Moto G Power profile: 150 ms RTT, 1.6 Mbps, 4× CPU slowdown)

| Template | Scenario        | Perf | A11y | LCP     | TBT   | CLS   | Transfer |
| -------- | --------------- | ---- | ---- | ------- | ----- | ----- | -------- |
| floral   | basic           | 100  | 100  | 1080 ms | 11 ms | 0.012 | 314 KB   |
| floral   | gallery         | 100  | 100  | 1057 ms | 8 ms  | 0.004 | 329 KB   |
| floral   | all-sections-en | 100  | 100  | 1059 ms | 13 ms | 0.006 | 334 KB   |
| floral   | all-sections-ar | 100  | 100  | 1059 ms | 9 ms  | 0.008 | 370 KB   |

### Desktop

Performance and accessibility are 100 on every page. LCP is 254–487 ms, TBT 0 ms, CLS ≤ 0.027.
Full table: `reports/performance/lighthouse-desktop.md`.

## Network budgets (enforced in CI)

`apps/web/e2e/performance-budget.spec.ts` loads each template × scenario in Chromium without
scrolling and fails if any compressed transfer budget is exceeded. It also fails on any
third-party request, and if a page carries a stylesheet other than its own template's.

| Resource             | Budget | Measured range (mobile project)                  |
| -------------------- | ------ | ------------------------------------------------ |
| HTML document        | 40 KB  | en/ar classic 33.6–40 KB (Dec 2026)              |
| JavaScript           | 150 KB | 147–150 KB (seven templates, Dec 2026)           |
| Linked CSS           | 20 KB  | 5 KB on every page                               |
| Fonts (Latin pages)  | 160 KB | 101–142 KB                                       |
| Fonts (Arabic pages) | 240 KB | 177–221 KB                                       |
| Images before scroll | 260 KB | 0 KB (no-image sample) to 65 KB (gallery sample) |
| Requests             | 30     | 13–25                                            |
| Third-party requests | 0      | 0                                                |

Fonts are budgeted per script because Arabic glyph sets are much larger: Amiri Regular's Arabic
subset alone is 106 KB, against ~20 KB for a Latin face.

## Server rendering

```bash
pnpm bench
```

Mean time per call, in-process (Vitest bench, `packages/invitation-templates/tests/render.bench.tsx`):

| Sample     | Floral (prepare + render) |
| ---------- | ------------------------- |
| en-minimal | 4.15 ms                   |
| en-classic | 10.15 ms                  |
| ar-classic | 10.24 ms                  |

Phase 1 (section templates) measured 2.0–4.1 ms for the full samples. The scroll-worlds render
about twice as much markup (stage, shots, planes, layer wrappers, per-element custom
properties) plus decoration. The rest is React rendering the markup. Invitations are
statically generated, so this cost is paid at build time, or once per on-demand render. The web
app logs a warning when any pipeline stage exceeds 50 ms.

## Where the bytes go

- **JavaScript, 147–150 KB.** About 135 KB is the Next.js App Router runtime plus React DOM, the
  floor for any App Router page. Scenes are server components. The rest is the client islands: the
  countdown, the RSVP and gift buttons, the scroll-world helpers and the template's opening. The
  sheets, `timed-glide.ts` and the sounds of Floral's opening (`opening-score.ts`) load only when
  needed. The budget test measures a phone with 4 cores, which also loads `timed-glide.ts`. Next's 39 KB polyfill chunk is
  `nomodule`, so modern browsers never download it. Scripts are async, which is why TBT stays
  near zero even with 4× CPU throttling.
- **CSS.** Two linked files are shared by every page: `@font-face` rules for the font catalog
  (15 fonts; 4.4 KB when it held 8) and the adapter/app styles (0.5 KB). Each template's own CSS (3.0 KB for Floral when
  measured) is inlined into `<head>`, only on that template's pages. React also
  serialises it into the RSC payload (as with Next's `inlineCss`), adding 1.4–2.8 KB to the HTML.
  The trade saves a render-blocking round-trip, which suits invitation traffic (mostly first
  visits, one page).
- **Fonts.** Self-hosted through `next/font`, split by `unicode-range` and `font-display: swap`,
  not preloaded. A page downloads only the faces and weights it actually renders: 2–6 files.
- **Images.** The hero is `fetchpriority="high"` with a preload hint. Everything else is native
  `loading="lazy"`. AVIF/WebP is served at the smallest `srcset` candidate that covers the
  rendered size.

## Scroll-World versus the phase 1 baseline

Same machine, same Lighthouse settings, same 12 pages.

| Metric                          | Phase 1 (section templates) | Phase 2 (Scroll-World)           |
| ------------------------------- | --------------------------- | -------------------------------- |
| Lighthouse perf / a11y, mobile  | 100 / 100 on all 12         | 100 / 100 on all 12              |
| Lighthouse perf / a11y, desktop | 100 / 100 on all 12         | 100 / 100 on all 12              |
| Mobile LCP (range)              | 0.91–1.07 s                 | 0.91–1.13 s                      |
| Mobile TBT (worst)              | 22 ms                       | 38 ms                            |
| CLS (worst, mobile / desktop)   | 0.030 / 0.013               | 0.012 / 0.027                    |
| JavaScript                      | 140 KB                      | 141 KB (+ keyboard-focus island) |
| HTML, `en-classic`, gzip        | n/a                         | 26 / 32 / 39 KB (M / L / F)      |
| Unit + integration tests        | 317                         | 435                              |
| Browser tests                   | 128                         | 164                              |

Every animation is a CSS scroll-driven animation on `transform`/`opacity`/`clip-path`, with no
layout per frame. The browser still restyles them on the main thread as the page scrolls, which
TBT does not show: see [Weak devices](#weak-devices). TBT is load-time work (hydrating the
countdown and focus islands), within run-to-run noise.

Fixes that measurement forced during phase 2:

- **A giant outlined monogram shifted on font swap** (desktop CLS 0.116, Performance 96). It is
  now SVG text in a fixed-proportion frame; glyph changes inside SVG are not layout shifts.
- **The names wrapped differently in the fallback and the web font** (CLS 0.062). The Minimalist
  headline is stacked again (a stable line count), as in phase 1.
- **Floral's HTML exceeded the 40 KB budget** (43–44 KB) because each ornament was inlined at every
  use, twice (HTML and RSC payload). The ornaments are now an SVG sprite: drawn once, then
  referenced with `<use>`.

## Weak devices

Everything above is load time. Scrolling is a separate cost: although the motion is declarative,
the browser still restyles every scroll-linked animation on the main thread for each scrolled
frame. An invitation has about 230 of them, and on a slow phone that was the whole frame budget.

Three things keep it light (December 2026):

- **Scenes sleep.** `WorldSleep` marks the scenes far from the guest with `data-sw-asleep`, and the
  browser skips their contents (`content-visibility: auto`). The server marks them too, so the
  first paint doesn't pay for them. It looks the same on every device, and assistive technology
  still reads everything.
- **One style pass per frame.** Reading or setting the scroll position inside a frame that has
  already moved its animations forces another pass. The glide (`WorldSnap`), `WorldSleep` and the
  scroll cue do it just after the frame instead. There were three passes per frame.
- **The light rendering.** Weak devices carry `data-sw-lite` on `<html>`: the same scenes, camera
  and choreography, without ambient motion on decoration, blurs and filters, and the moving parts
  of the lens; the music's reverb is shorter and mono. The rules are in
  `InvitationView.module.css`. It applies when the device reports 4 GB of memory or less, is a
  phone with 4 cores or fewer (both Chromium only), or when most frames of one glide take longer
  than 30 ms. The last rule covers every browser, and is remembered for the visit.

Floral `en-classic`, 360×640 at 2×, headless Chromium with a 6× CPU slowdown and software
rendering, one run each. These are lab numbers for comparison, not a real phone:

| Measure                        | Before | After, light rendering |
| ------------------------------ | ------ | ---------------------- |
| Scrolling, average             | 11 fps | 45 fps                 |
| Scrolling, 95th percentile     | 167 ms | 33 ms                  |
| Opening the envelope, average  | 42 fps | 56 fps                 |
| Main-thread work while loading | 5.3 s  | 2.0 s                  |

**Timed glides.** On a Samsung A30s that was still a little laggy: every scrolled frame needs the
main thread. A glide always ends at a known stop, so with the light rendering it is no longer
scrolled. `timed-glide.ts` replaces each scroll-driven animation the glide crosses with a timed one
of the same keyframes and pace, which the browser plays on the compositor, and scrolls once at the
end. Clip reveals (`clip-path`) still use the main thread. It is a separate chunk that only weak
devices download; without support for it, glides scroll as before.

Time between frames while paging, same lab setup (median / 95th percentile / worst). For scrolled
glides a frame is one main-thread update, for timed glides one drawn by the compositor:

| `ar-classic` | Scrolled glide   | Timed glide     |
| ------------ | ---------------- | --------------- |
| Floral       | 29 / 55 / 350 ms | 17 / 23 / 35 ms |
| Andalus      | 26 / 44 / 200 ms | 17 / 25 / 35 ms |

The lab slows the processor, not the graphics chip, so a real phone remains the test.

A template must mark its lens with `data-sw-lens` and keep the moving parts in `i` and `::after`,
so the light rendering can leave them out. `apps/web/e2e/weak-devices.spec.ts` checks all of this.

## What measurement changed

1. **Every invitation shipped every template's CSS.** The first build linked all three templates'
   stylesheets on every page (12.2 KB compressed across 4 requests). Bundlers attach imported CSS
   to every route that can reach the module, even through a dynamic `import()` that never runs.
   A minimal reproduction confirmed it, and no Next config changes it. The cost would have grown
   with every template added. Fix: template CSS Modules are precompiled (Lightning CSS, Next's
   compiler and targets) into typed class maps plus a stylesheet the implementation carries and
   React hoists. Per page (en-classic, HTML + CSS): Minimalist 20.3 → 16.9 KB, Luxury 23.2 →
   21.5 KB, Floral 24.3 → 22.6 KB, from 5 requests to 3. Adding templates now costs other pages
   nothing. Bonus: the typed class maps caught a class used in Luxury's markup that didn't exist
   in its CSS.
2. **Hero entrance fades delayed LCP by about 2 s.** Above-the-fold content faded in from
   `opacity: 0` with staggered delays, and a hidden element doesn't count as painted. Mobile LCP
   was 2.8–3.3 s on 7 of 10 pages measured before the run aborted, and some runs failed with "no
   contentful paint". Entrances now animate `transform` only: LCP 0.9–1.1 s on all pages.
3. **Scroll reveals failed contrast at rest.** Lighthouse's axe run found text at 1.04:1 contrast.
   Scroll-linked fades stop wherever the user stops scrolling. The e2e axe suite had been forcing
   reduced motion, which hid the problem. Reveals are now transform-only, the range is guaranteed
   to complete, and axe runs with motion on.
4. **A `font-weight: 600` cost 112 KB on Arabic pages.** Amiri ships 400/700 only, so a few 600
   labels pulled in the 98 KB bold file plus its 14 KB Latin range. Arabic emphasis in those
   places now uses size: Luxury and Floral Arabic fonts went from 294 KB to 177 KB.

One test was also wrong about the browser. Chromium starts fetching `loading="lazy"` images up to
~3000 px ahead when the connection type is unknown, as in headless on localhost. The lazy-loading
e2e test now pins a 4G profile, where the threshold is 1250 px, which is what real phones see.

## Guidelines

For template authors (details in [TEMPLATE_DEVELOPMENT.md](./TEMPLATE_DEVELOPMENT.md)):

- Never import `.css` from template code. Author `*.module.css` and use the generated maps.
- Only the hero image gets `priority`. Give every image an accurate `sizes`.
- Animate `transform`, `opacity` and `clip-path` only. Never hide above-the-fold content, even briefly.
- Under `:lang(ar)`, avoid weights the Arabic face doesn't ship. Each extra Arabic weight is
  ~100 KB.
- Add no client components. If interactivity is unavoidable, make it a small island like
  `Countdown`: hydration-safe placeholders, no layout shift.
- Run `pnpm test:e2e` (budgets) and `pnpm perf` before shipping a template.

## Known limitations

- **CSP allows `'unsafe-inline'` scripts and styles.** Next's statically generated pages embed
  inline bootstrap scripts, and per-request nonces would force dynamic rendering (no SSG/CDN
  caching). Styles need it for the theme's CSS-variable `style` attribute and the inlined template
  stylesheet. There is no user-controlled HTML anywhere (React escaping; the
  one `dangerouslySetInnerHTML` is the opening's own inline script), and URLs and CSS values are validated, which limits the exposure.
- **The 135 KB JS floor belongs to the framework.** Removing it would mean leaving the App Router
  for invitation pages (e.g. a plain RSC/HTML renderer), which the engine allows but this
  foundation doesn't do.
- **Inlined template CSS appears twice in the HTML** (`<style>` and RSC payload), 1.4–2.8 KB
  compressed. Returning visitors re-download it with the HTML.
- **`@font-face` rules for all 15 catalog fonts ship on every page.** Only the
  used font files download.
- **Fonts are not preloaded.** Each page uses 2–4 of 15 families, chosen at runtime by the theme.
  `swap` plus metric-adjusted fallbacks keep CLS ≤ 0.03.
- **Remote (`https:`) images are not optimised.** Proxying arbitrary hosts through the optimiser
  would make it an open proxy. Production media should come from an allow-listed storage origin
  added to `images.remotePatterns`.
- **Floral's and Dunes' `en-classic` HTML sits close to the budget** (39.2 of 40 KB compressed). Decoration
  added to them should reuse the sprite and avoid adding new per-layer markup.
- **Server rendering is about 2× phase 1** (static generation; paid at build time).
- **Scroll-driven animations need a recent browser** (Chrome/Edge 115+, Safari 26+). Firefox and
  older browsers get the static presentation, which shows the complete content.
- **Browser tests run in Chromium only** (desktop and Pixel 7 profiles). Visual baselines are
  platform-specific (generated on Linux).
- **Measurements are lab data from localhost**, as described in the summary.
