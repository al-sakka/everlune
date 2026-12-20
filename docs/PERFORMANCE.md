# Performance

Every number here was measured on the production build (`EVERLUNE_ENABLE_PREVIEW=1 next build &&
next start`). Each section says how to reproduce it. Nothing was tuned from assumptions. Four
first-build assumptions turned out wrong, and the fixes are listed under
[What measurement changed](#what-measurement-changed).

## Summary

| Metric (worst page across 3 templates × 4 scenarios) | Mobile (simulated slow 4G) | Desktop | "Good" threshold |
| ---------------------------------------------------- | -------------------------- | ------- | ---------------- |
| Lighthouse performance                               | 100 (all pages)            | 100     | ≥ 90             |
| Lighthouse accessibility                             | 100 (all pages)            | 100     |                  |
| Largest Contentful Paint                             | 1.07 s                     | 0.31 s  | ≤ 2.5 s          |
| Total Blocking Time                                  | 22 ms                      | 0 ms    | ≤ 200 ms         |
| Cumulative Layout Shift                              | 0.030                      | 0.013   | ≤ 0.1            |
| JavaScript (compressed)                              | 140 KB, same on every page | 140 KB  |                  |
| Server render (prepare + render, full invitation)    | 2.2–3.9 ms mean            |         |                  |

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

| Template   | Scenario        | Perf | A11y | LCP     | TBT   | CLS   | Transfer |
| ---------- | --------------- | ---- | ---- | ------- | ----- | ----- | -------- |
| minimalist | basic           | 100  | 100  | 908 ms  | 10 ms | 0.006 | 256 KB   |
| minimalist | gallery         | 100  | 100  | 998 ms  | 22 ms | 0.006 | 287 KB   |
| minimalist | all-sections-en | 100  | 100  | 914 ms  | 17 ms | 0.006 | 272 KB   |
| minimalist | all-sections-ar | 100  | 100  | 915 ms  | 7 ms  | 0.005 | 395 KB   |
| luxury     | basic           | 100  | 100  | 913 ms  | 4 ms  | 0.021 | 261 KB   |
| luxury     | gallery         | 100  | 100  | 1064 ms | 13 ms | 0.022 | 334 KB   |
| luxury     | all-sections-en | 100  | 100  | 1062 ms | 6 ms  | 0.028 | 318 KB   |
| luxury     | all-sections-ar | 100  | 100  | 1065 ms | 12 ms | 0.013 | 354 KB   |
| floral     | basic           | 100  | 100  | 907 ms  | 7 ms  | 0.017 | 301 KB   |
| floral     | gallery         | 100  | 100  | 1062 ms | 19 ms | 0.008 | 331 KB   |
| floral     | all-sections-en | 100  | 100  | 1063 ms | 7 ms  | 0.008 | 318 KB   |
| floral     | all-sections-ar | 100  | 100  | 1061 ms | 6 ms  | 0.030 | 354 KB   |

### Desktop

Performance and accessibility are 100 on every page. LCP is 254–307 ms, TBT 0 ms, CLS ≤ 0.013.
Full table: `reports/performance/lighthouse-desktop.md`.

## Network budgets (enforced in CI)

`apps/web/e2e/performance-budget.spec.ts` loads each template × scenario in Chromium without
scrolling and fails if any compressed transfer budget is exceeded. It also fails on any
third-party request, and if a page carries a stylesheet other than its own template's.

| Resource             | Budget | Measured range (mobile project)                  |
| -------------------- | ------ | ------------------------------------------------ |
| HTML document        | 40 KB  | 5–18 KB (includes the template's inlined CSS)    |
| JavaScript           | 150 KB | 135 KB on every page                             |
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

| Sample     | Pipeline only (validate → context) | Minimalist (prepare + render) | Luxury  | Floral  |
| ---------- | ---------------------------------- | ----------------------------- | ------- | ------- |
| en-minimal | 0.17 ms                            | 0.48 ms                       | 1.08 ms | 1.25 ms |
| en-classic | 0.36 ms                            | 2.18 ms                       | 2.66 ms | 3.90 ms |
| ar-classic | 0.36 ms                            | 2.02 ms                       | 2.79 ms | 4.12 ms |

The engine is ~10–15 % of render time. The rest is React rendering the markup. Invitations are
statically generated, so this cost is paid at build time, or once per on-demand render. The web
app logs a warning when any pipeline stage exceeds 50 ms.

## Where the bytes go

- **JavaScript, 135 KB, identical on every page.** This is the Next.js App Router runtime plus
  React DOM, the floor for any App Router page. Templates are server components and ship no JS.
  The only client code is the `Countdown` island, 0.8 KB. Next's 39 KB polyfill chunk is
  `nomodule`, so modern browsers never download it. Scripts are async, which is why TBT stays
  near zero even with 4× CPU throttling.
- **CSS.** Two linked files are shared by every page: `@font-face` rules for the 8-font catalog
  (4.4 KB) and the adapter/app styles (0.5 KB). Each template's own CSS (1.9 KB Minimalist, 3.0 KB
  Luxury, 3.0 KB Floral) is inlined into `<head>`, only on that template's pages. React also
  serialises it into the RSC payload (as with Next's `inlineCss`), adding 1.4–2.8 KB to the HTML.
  The trade saves a render-blocking round-trip, which suits invitation traffic (mostly first
  visits, one page).
- **Fonts.** Self-hosted through `next/font`, split by `unicode-range` and `font-display: swap`,
  not preloaded. A page downloads only the faces and weights it actually renders: 2–6 files.
- **Images.** The hero is `fetchpriority="high"` with a preload hint. Everything else is native
  `loading="lazy"`. AVIF/WebP is served at the smallest `srcset` candidate that covers the
  rendered size.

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
- Animate `transform` only. Never hide above-the-fold content, even briefly.
- Under `:lang(ar)`, avoid weights the Arabic face doesn't ship. Each extra Arabic weight is
  ~100 KB.
- Add no client components. If interactivity is unavoidable, make it a small island like
  `Countdown`: hydration-safe placeholders, no layout shift.
- Run `pnpm test:e2e` (budgets) and `pnpm perf` before shipping a template.

## Known limitations

- **CSP allows `'unsafe-inline'` scripts and styles.** Next's statically generated pages embed
  inline bootstrap scripts, and per-request nonces would force dynamic rendering (no SSG/CDN
  caching). Styles need it for the theme's CSS-variable `style` attribute and the inlined template
  stylesheet. There is no user-controlled HTML anywhere (React escaping, no
  `dangerouslySetInnerHTML`), and URLs and CSS values are validated, which limits the exposure.
- **The 135 KB JS floor belongs to the framework.** Removing it would mean leaving the App Router
  for invitation pages (e.g. a plain RSC/HTML renderer), which the engine allows but this
  foundation doesn't do.
- **Inlined template CSS appears twice in the HTML** (`<style>` and RSC payload), 1.4–2.8 KB
  compressed. Returning visitors re-download it with the HTML.
- **`@font-face` rules for all 8 catalog fonts ship on every page** (4.4 KB compressed). Only the
  used font files download.
- **Fonts are not preloaded.** Each page uses 2–4 of 8 families, chosen at runtime by the theme.
  `swap` plus metric-adjusted fallbacks keep CLS ≤ 0.03.
- **Remote (`https:`) images are not optimised.** Proxying arbitrary hosts through the optimiser
  would make it an open proxy. Production media should come from an allow-listed storage origin
  added to `images.remotePatterns`.
- **Browser tests run in Chromium only** (desktop and Pixel 7 profiles). Visual baselines are
  platform-specific (generated on Linux).
- **Measurements are lab data from localhost**, as described in the summary.
