# Everlune

Wedding invitations in Arabic and English, rendered by a data-driven, framework-independent
template engine. Every template is a cinematic, scroll-driven world (see
[Scroll-World](docs/SCROLL_WORLD.md)). This repository contains the whole product:

- the invitation engine and its React/Next.js adapters
- seven templates (Floral, Celestial, Deco, Andalus, Pearl, Voyage and Dunes), each in light and
  dark moods
- the website: homepage, live examples, the invitation editor, Google sign-in, Paymob and InstaPay checkout,
  the couple's account with a live RSVP guest list
- a preview tool and the quality tooling around them

Data lives in Cloudflare D1 and photos in Workers KV. A local SQLite stand-in is used offline
and in tests.

## Quick start

Requirements: Node.js ≥ 22.12, pnpm 12 (`corepack enable` picks up the pinned version).

```bash
pnpm install
pnpm dev                      # http://localhost:3000
```

- `http://localhost:3000/`: the homepage. The real invitation playing in a phone, the film,
  style cards, how it works (with a WhatsApp example), pricing and the way into Discord
- `http://localhost:3000/showcase/<template>[-dark]` (e.g. `floral`, `deco-dark`): each style's full live example, with a
  light/dark switch that keeps the visitor's place and a "Use this template" bar
- `http://localhost:3000/create`: the invitation editor. After sign-in and payment (`/checkout`),
  it publishes the invitation at `/i/[slug]`
- `http://localhost:3000/account`: the couple's invitations and each one's guest list
  (`/account/guests/[id]`: RSVP replies, totals, search, CSV export) and personal invitations
  (`/account/invite/[id]`: a signed link and a photo for each guest)
- `http://localhost:3000/samples`: sample invitations served through the public route `/i/[slug]`
- `http://localhost:3000/preview`: every template × every sample × every preset, with engine diagnostics
- `http://localhost:3000/preview/studio`: scroll-world studio. Switch template, sample, language
  and device frame, scrub the timeline, jump to scenes and outline layers

## Commands

| Command                     | What it does                                                                                            |
| --------------------------- | ------------------------------------------------------------------------------------------------------- |
| `pnpm dev`                  | Next.js dev server (preview tool enabled) + template style compiler in watch mode                       |
| `pnpm build` / `pnpm start` | Production build / server                                                                               |
| `pnpm typecheck`            | Strict `tsc` for every package (via Turborepo)                                                          |
| `pnpm lint`                 | ESLint (type-aware, a11y, architecture boundaries), stale-generated-styles check, RTL logical-CSS check |
| `pnpm test`                 | Unit + integration tests (Vitest, all packages)                                                         |
| `pnpm test:e2e`             | Builds production, runs Playwright: desktop, mobile, RTL, axe, images, visual                           |
| `pnpm bench`                | Server-side pipeline + render benchmarks per template                                                   |
| `pnpm perf`                 | Lighthouse suite (needs a running preview-enabled server, see below)                                    |
| `pnpm format`               | Prettier                                                                                                |
| `pnpm photos`               | Upload, list or delete the site's own photos in Workers KV (`scripts/site-photos.mjs`)                  |
| `pnpm referrals`            | Manage referral (discount) codes (`scripts/referrals.mjs`)                                              |
| `pnpm stats`                | Visits, checkouts, sales and revenue by source (`scripts/stats.mjs`)                                    |
| `pnpm ad-permissions`       | Published invitations whose couple allows showing them in ads (`scripts/ad-permissions.mjs`)            |
| `pnpm ai:childhood`         | Try the AI childhood portrait on a photo (`scripts/generate-childhood-portrait.mjs`)                    |
| `pnpm check`                | format check + lint + typecheck + tests                                                                 |

### Database

Migrations live in `apps/web/migrations`. The local stand-in applies them automatically. For the
Cloudflare D1 database, run `pnpm --filter @everlune/web db:migrate` (this changes the live
database).

### Deploy

Every merge to `main` goes live on everlune.me by itself (`.github/workflows/ci.yml`): after all
the tests pass, GitHub builds with OpenNext and deploys the Worker (`apps/web/wrangler.jsonc`). It
stops if the live database lacks a migration: apply it by hand (above), then re-run the job.

The live site's keys are the Worker's secrets in Cloudflare (`wrangler secret put <NAME>`), not
`.env.local`, which is for local development. GitHub needs two secrets of its own:
`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_DEPLOY_TOKEN`.

To deploy by hand: `pnpm --filter @everlune/web run deploy`.

### Browser tests

```bash
pnpm --filter @everlune/web exec playwright install chromium
# Linux only, once: system libraries for Chromium
sudo pnpm --filter @everlune/web exec playwright install-deps chromium
pnpm test:e2e
```

### Performance benchmarks

```bash
EVERLUNE_ENABLE_PREVIEW=1 pnpm build
EVERLUNE_ENABLE_PREVIEW=1 pnpm start &
pnpm perf --base http://localhost:3000 --runs 3
# → reports/performance/lighthouse-mobile.{json,md}
```

## Repository layout

```text
apps/web                         Next.js site: routes, editor, auth, payments, RSVP, storage, preview tool, e2e
packages/invitation-core         Domain model, validation, theming, i18n, registry, pipeline (no framework)
packages/invitation-react        React adapter: template contract, renderer, primitives, client islands
packages/invitation-templates    The seven templates + registry + conformance tests
packages/fixtures                Sample invitations (English, Arabic, long names, no images, …)
scripts/                         RTL CSS guard, image generators, preview capture, site photos, Lighthouse suite
brand/                           Logos, icons, and the film's source (brand/ad)
docs/                            Architecture, engine API, template guide, performance report
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): packages, data model, pipeline, theming, i18n, security, decisions
- [Engine API](docs/ENGINE_API.md): public API reference
- [Scroll-World engine](docs/SCROLL_WORLD.md): timeline, camera, scenes, layers, transitions,
  responsive composition, reduced motion, and how to build a new template
- [Template development](docs/TEMPLATE_DEVELOPMENT.md): adding a template, step by step
- [`everlune-moods` skill](.claude/skills/everlune-moods/SKILL.md): how a new template or mood
  must match Floral, and how to offer it on the site
- [Performance](docs/PERFORMANCE.md): budgets, measurements, guidelines, known limitations

## Configuration

| Variable                  | Default                 | Purpose                                                  |
| ------------------------- | ----------------------- | -------------------------------------------------------- |
| `EVERLUNE_SITE_URL`       | `http://localhost:3000` | Absolute URLs for Open Graph images (read at build time) |
| `EVERLUNE_ENABLE_PREVIEW` | unset                   | `1` includes the preview tool in production builds       |

Cloudflare, Google sign-in, Paymob and InstaPay settings, plus the optional storage and public-origin settings,
are documented in [`apps/web/.env.example`](apps/web/.env.example). Copy it to
`apps/web/.env.local`, which is never committed.
