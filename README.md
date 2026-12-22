# Everlune

Wedding invitations in Arabic and English, rendered by a data-driven, framework-independent
template engine. Every template is a cinematic, scroll-driven world (see
[Scroll-World](docs/SCROLL_WORLD.md)). This repository contains the engineering foundation: the invitation engine,
its React/Next.js adapters, three demonstration templates, a preview tool and the quality
tooling around them.

## Quick start

Requirements: Node.js ≥ 22.12, pnpm 12 (`corepack enable` picks up the pinned version).

```bash
pnpm install
pnpm dev                      # http://localhost:3000
```

- `http://localhost:3000/`: the homepage. Value proposition with the real invitation playing in a
  phone, a then-and-now slider, template cards, how it works, pricing and FAQ
- `http://localhost:3000/showcase/<minimalist|luxury|floral>`: each template's full live example,
  with a template switcher that keeps the visitor's place and a "Use this template" bar
- `http://localhost:3000/create`: placeholder until the editor ships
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
| `pnpm check`                | format check + lint + typecheck + tests                                                                 |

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
apps/web                         Next.js adapter: routes, fonts, image optimiser, preview tool, e2e tests
packages/invitation-core         Domain model, validation, theming, i18n, registry, pipeline (no framework)
packages/invitation-react        React adapter: template contract, renderer, primitives, Countdown island
packages/invitation-templates    Minimalist, Luxury and Floral templates + registry + conformance tests
packages/fixtures                Sample invitations (English, Arabic, long names, no images, …)
scripts/                         RTL CSS guard, sample-image generator, preview capture, Lighthouse suite
docs/                            Architecture, engine API, template guide, performance report
```

## Documentation

- [Architecture](docs/ARCHITECTURE.md): packages, data model, pipeline, theming, i18n, security, decisions
- [Engine API](docs/ENGINE_API.md): public API reference
- [Scroll-World engine](docs/SCROLL_WORLD.md): timeline, camera, scenes, layers, transitions,
  responsive composition, reduced motion, and how to build a new template
- [Template development](docs/TEMPLATE_DEVELOPMENT.md): adding a template, step by step
- [Performance](docs/PERFORMANCE.md): budgets, measurements, guidelines, known limitations

## Configuration

| Variable                  | Default                 | Purpose                                                  |
| ------------------------- | ----------------------- | -------------------------------------------------------- |
| `EVERLUNE_SITE_URL`       | `http://localhost:3000` | Absolute URLs for Open Graph images and calendar exports |
| `EVERLUNE_ENABLE_PREVIEW` | unset                   | `1` includes the preview tool in production builds       |
| `EVERLUNE_WHATSAPP`       | unset                   | Homepage "chat with us" number, e.g. `201001234567`      |
