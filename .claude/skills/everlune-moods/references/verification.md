# Verification

Run everything. A template isn't done until each check below passes, or the report says plainly which didn't and why.

## Static checks (repo root)

```bash
pnpm --filter @everlune/invitation-templates styles   # regenerate *.styles.ts / stylesheet.ts / *.island.ts
pnpm format:check                                     # or: pnpm exec prettier --write <changed files>
pnpm lint                                             # includes styles --check and lint:css (logical properties)
pnpm typecheck
pnpm test                                             # conformance + scroll-world run for every registered template
```

What the unit suites enforce per template and sample (`packages/invitation-templates/tests/`):

- **conformance**:
  - the implementation matches the manifest; both locales; a preview image
  - deterministic render
  - its own stylesheet exactly once
  - `lang`/`dir` set; one `<main>`, one `<h1>`
  - every resolved section rendered
  - images with dimensions and alt, at most one prioritised
  - no inline handlers or `javascript:` links; safe external links
- **scroll-world**:
  - a coherent plan; the stage never empty; ends fully composed
  - every content layer whole before a neighbour covers it
  - content inside the stage horizontally, in landscape and portrait
- **extensibility**: registry behaviour.

## End-to-end (production build)

Ports: the user's own `next dev` is on 3000 together with a cloudflared tunnel. Leave both alone. Use 3220 for the app and 3298 for the mock providers.

```bash
cd apps/web
EVERLUNE_ENABLE_PREVIEW=1 NEXT_TELEMETRY_DISABLED=1 pnpm build   # without the flag /preview 404s and ~70 tests fail
# start: next start -p 3220 plus the mock providers on 3298 (see apps/web/e2e/mocks/providers.mjs and playwright.config.ts)
E2E_BASE_URL=http://localhost:3220 E2E_MOCK_PORT=3298 npx playwright test
# stop only what you started:
pkill -f "next start -p 3220"; pkill -f "e2e/mocks/providers.mjs"
```

Re-run a failing spec once before concluding it is flaky. Report any flake you saw.

**Budgets** (`e2e/performance-budget.spec.ts`), per sample:

- HTML ≤ 40 KB compressed (includes the inlined template CSS)
- JS ≤ 150 KB
- CSS ≤ 20 KB
- fonts ≤ 160 KB latin / 240 KB arabic
- images before scrolling ≤ 260 KB

The Arabic samples are the tightest.

## Manual pass in a real browser (required)

Use Playwright WebKit (Safari's engine) with device emulation. Guests mostly use iPhones. Do this for **light and dark**, **en and ar**, with and without a hero photo (`/preview/<id>/<sample>`, e.g. `en-classic`, `ar-classic`, `en-gallery`, `en-long-names`, `ar-long-names`, `en-mixed-direction`).

Devices: iPhone SE (320×568 and 375×667), iPhone 13 (390×844), iPhone 15 Pro Max (430×932), Pixel 7 in Chromium, iPad portrait, and desktop at 1366×768 and 1920×1080.

Check:

1. **Opening**:
   - appears on first visit with no flash of the page; the `?to=Sara` greeting
   - one tap opens it, ≤ about 3.5 s to the first scene
   - a reload skips it; `/showcase/<id>` shows it every time
   - the showcase mood switch keeps it closed and stays at the same scroll position
   - reduced motion skips it
2. **Every scene at rest and mid-scroll**:
   - no text overlapping text or photos
   - nothing clipped (script ascenders and descenders, long names)
   - no horizontal page scroll
   - photos cropped well for portrait and landscape images
3. **Fast scrolling**: flick through the whole page. No scene or beat may be skipped (story pages, gallery pairs, location), and snapping lands on composed moments.
4. **RSVP**:
   - "Reply now" opens the sheet, themed in the template's colours (light and dark) and in RTL for Arabic
   - submit in demo mode; the status line "You are coming · N" sits on its own centred line under the button
5. **Closing**: signature, farewell and illustration; the showcase's "Use this template" bar doesn't cover content.
6. **Static mode**: emulate `prefers-reduced-motion: reduce` and a short viewport (height < 30rem). Everything is readable in order.
7. **Console**: no errors or hydration warnings. Use `trackErrors` from `e2e/helpers.ts` in ad-hoc scripts.

Screenshots: the user's data quota is limited. Take only the screenshots you need, keep them small (viewport-sized, JPEG/WebP), and delete temporary files afterwards.
