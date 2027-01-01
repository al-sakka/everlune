# Architecture

Everlune renders wedding invitations from validated data through interchangeable templates.
This document describes the system as implemented in this repository.

## Goals that shaped the design

1. **Templates are data + presentation, never engine changes.** Adding a template touches its
   own folder and one registry line.
2. **Guests get static HTML.** The invitation is fully readable before (and without) JavaScript;
   JavaScript only adds small islands (countdown, reply form, paced
   scrolling, the opening).
3. **Nothing from storage is trusted.** Every invitation is validated on every render.
4. **Arabic and English are first-class.** Direction, digits, typography and layout mirroring are
   engine concerns, not template afterthoughts.
5. **Deterministic output.** Same input + template version ⇒ byte-identical HTML.

## Packages

```text
apps/web                     Next.js site: routes, fonts, image optimisation, editor, auth, payments, RSVP, preview tool
  │
  ├── @everlune/invitation-templates   The seven templates + registry (React + precompiled CSS Modules)
  │     │
  │     └── @everlune/invitation-react   React adapter: template contract, renderer, primitives,
  │           │                          client islands
  │           │
  │           └── @everlune/invitation-core   Framework-independent domain: schemas, validation,
  │                                           theming, localisation, registry, pipeline
  │
  └── @everlune/fixtures       Sample invitations (preview, tests, benchmarks)
```

| Package                          | Responsibility                                                                                                                                                                                | May depend on       |
| -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------- |
| `@everlune/invitation-core`      | Zod schemas and domain types, validation, theme engine (merge, contrast checks, CSS variables), en/ar localisation, template manifest contract, registry, render pipeline                     | `zod` only          |
| `@everlune/invitation-react`     | React half of the template contract (`ReactTemplate`), `InvitationView` renderer, primitives (`InvitationImage`, `Message`, `Paragraphs`), client islands (countdown, RSVP, gifts, scrolling) | core, React (peer)  |
| `@everlune/invitation-templates` | Template manifests + implementations, the registry instance, shared template helpers, conformance tests                                                                                       | core, react adapter |
| `@everlune/fixtures`             | Sample invitation documents, including a deliberately broken one                                                                                                                              | core (types)        |
| `apps/web`                       | Next.js App Router integration: invitation routes, calendar export, preview tool, fonts, image optimiser, security headers                                                                    | everything          |

These boundaries are **enforced** by `no-restricted-imports` rules in
[`eslint.config.mjs`](../eslint.config.mjs): the core cannot import React, Next.js or other
workspace packages; the React adapter cannot import Next.js or templates; templates cannot
import Next.js or fixtures. Workspace dependencies form a DAG, so package-level cycles are
impossible.

> The initial plan proposed a `packages/shared` package. Nothing genuinely shared has emerged
> (configuration lives at the root, sample data has its own package), so it was not created.
> Creating it now would be a premature abstraction.

### Source-distributed packages

Workspace packages export their TypeScript source (`"exports": { ".": "./src/index.ts" }`).
Next.js compiles them via `transpilePackages`, Vitest runs them directly, and `tsc` type-checks
each package in strict mode. No `dist/` builds means no stale artefacts, no watch-mode
orchestration and instant cross-package refactors. If the core is ever published or consumed
outside this monorepo, it can gain a `tsc` build without API changes.

## Invitation data model

Defined in [`schemas/invitation.ts`](../packages/invitation-core/src/schemas/invitation.ts).
Types are inferred from the Zod schemas (`Invitation = z.output<…>`), so validation and types
cannot drift.

```ts
{
  schemaVersion: 1,                       // bump with a migration
  id: 'layla-and-omar',                    // URL slug
  template: { id: 'floral', version?: '2' | '2.0.0' },
  locale: 'en' | 'ar',
  couple: { partner1: Person, partner2: Person },     // fullName, displayName?, family?
  event: { date: 'YYYY-MM-DD', startTime: 'HH:mm', endTime?, timeZone: IANA, venue },
  sections: Section[],                    // ordered, each type at most once
  gifts?: { partner1, partner2, home },   // what they would love: { interests, note? } each
  theme: { preset?: string, tokens: ThemePatch },
  settings: { motion: 'full'|'reduced'|'none', numerals: 'native'|'latin', credit: boolean },
}
```

Design notes:

- **Partners, not bride/groom.** `partner1`/`partner2` keeps the model neutral; order is the
  customer's choice (Arabic invitations traditionally list the groom first).
- **Wall-clock dates.** `date`/`startTime` are what is printed on the invitation; `timeZone` is
  only used to compute absolute instants (countdown, calendar export). Formatting never depends on
  the server's or guest's time zone.
- **Section visibility replaces global `showX` flags.** Each section has `visible`, `data`
  (customer content) and `options` (presentation switches). One source of truth per section.
- **Images live with the section that uses them** (`hero.data.image`, `gallery.data.images`, …)
  and always carry intrinsic `width`/`height` and an explicit `alt` (empty = decorative).
- **Strict objects everywhere.** Unknown keys are rejected; forward compatibility is handled
  by `schemaVersion`.

### Sections

Ten section types (`hero`, `couple`, `story`, `countdown`, `details`, `location`, `gallery`,
`schedule`, `rsvp`, `closing`), each with its own schema in
[`schemas/sections.ts`](../packages/invitation-core/src/schemas/sections.ts). `hero`, `countdown`,
`details` and `location` are _derivable_: their content comes from the couple/event facts, so a
template may declare them `required` and the engine can always render them.

Section resolution ([`sections/resolve.ts`](../packages/invitation-core/src/sections/resolve.ts)):

1. Hidden sections are dropped, unless the template requires them (then forced visible + diagnostic).
2. Sections the template does not implement are dropped (diagnostic).
3. Required sections missing from the invitation are added with defaults.
4. Order: the invitation's order if the template sets `allowReorder`, otherwise the template's.

## Template contract

A template has two halves:

- **Manifest** (framework-independent, pure data, validated by the core): id, immutable semver
  version, localised name/description, preview image, supported locales, section order /
  required sections / reorder policy, extra content requirements, theme defaults, presets,
  customisable theme paths, and template messages.
- **Implementation** (adapter-specific; for React a `ReactTemplate`): a `Frame` component plus
  either a **world** (a validated scroll-world definition and scene components that cover every
  declared section; every shipped template) or one component per declared section (the
  simpler legacy form, still supported). Loaded lazily.

Manifests are validated at registration with both structural (Zod) and semantic rules: section
order without duplicates, required ⊆ order and derivable, customisation paths that exist,
complete/consistent translations of template messages, and **accessible palettes** (defaults and
every preset must pass contrast checks). The React adapter additionally verifies on first load
that the implementation provides exactly the declared section components.

See [TEMPLATE_DEVELOPMENT.md](./TEMPLATE_DEVELOPMENT.md).

## Scroll-World engine

Templates render as cinematic, scroll-driven worlds. The engine lives in
`invitation-core/src/scroll-world` (schema, timeline, camera model, compiler, stylesheet; no
framework) and `invitation-react/src/world` (renderer components). Definitions compile to CSS
custom properties that drive CSS scroll-driven animations, which the browser plays against the scroll
position. Small islands pace the scrolling and put distant scenes to sleep. On weak devices they
also lighten the rendering and play each step as timed animations. Reduced motion, unsupported browsers and short
viewports get a static, full-height presentation of the same markup. See
[SCROLL_WORLD.md](./SCROLL_WORLD.md).

## Registry

[`registry/registry.ts`](../packages/invitation-core/src/registry/registry.ts) is generic over
the implementation type (`createTemplateRegistry<ReactTemplate>()`):

- `register({ manifest, load })` validates and rejects duplicate `id@version`;
- `resolve(id, spec?)` returns the latest version, the latest of a major line (`"1"`) or an exact
  version (`"1.2.0"`) — published invitations can pin the version they were designed with;
- `load(manifest)` calls the lazy loader **once**, validates the implementation, and does not cache
  failures (a transient chunk-load error stays retryable);
- `list()` returns metadata for galleries without loading any rendering code.

## Rendering pipeline

[`rendering/pipeline.ts`](../packages/invitation-core/src/rendering/pipeline.ts). Each stage is a
pure function in its own module:

| Stage           | Module                               | Output                                                        |
| --------------- | ------------------------------------ | ------------------------------------------------------------- |
| load            | `InvitationSource` (host)            | `unknown` raw document                                        |
| validate        | `validation/validate-invitation`     | `Invitation` or `INVALID_INVITATION` with issue paths         |
| resolveTemplate | `registry` + `sections/requirements` | manifest (honours version pins / preview overrides)           |
| resolveLocale   | `localization/resolve`               | locale definition, formatters, merged message catalog         |
| resolveTheme    | `themes/resolve`                     | merged tokens, CSS variables, `data-*` switches, diagnostics  |
| resolveSections | `sections/resolve`                   | ordered, visible, supported sections (customisations applied) |
| buildContext    | `rendering/build-context`            | immutable, serialisable `RenderContext`                       |
| loadTemplate    | `registry.load`                      | template implementation                                       |
| render          | adapter (`InvitationView`)           | HTML (server)                                                 |
| enhance         | adapter (`Countdown` island)         | live countdown (client)                                       |

Expected failures are returned as `Result` values with stable error codes
(`INVITATION_NOT_FOUND`, `INVALID_INVITATION`, `TEMPLATE_NOT_FOUND`, `TEMPLATE_VERSION_NOT_FOUND`,
`LOCALE_NOT_SUPPORTED`, `TEMPLATE_REQUIREMENT_UNMET`, `TEMPLATE_LOAD_FAILED`, `SOURCE_FAILED`);
exceptions are reserved for programmer errors. Non-fatal findings (dropped sections, rejected
customisations, low contrast) are collected as `diagnostics` on the context.

**Determinism.** No stage reads the clock, randomness or ambient locale/time zone. Dates are
formatted from UTC-constructed instants with an explicit `timeZone: 'UTC'`. The calendar export
derives `DTSTAMP` from the event. Tests assert identical JSON contexts and identical HTML for
repeated runs. `onStage` receives stage timings for observability without affecting output.

**The render context** ([`models/render-context.ts`](../packages/invitation-core/src/models/render-context.ts))
is the only input a template receives: every string localised, every image resolved, every
fallback (titles, map links, time ranges) applied. Templates make presentation decisions only.

## Theme engine

Tokens ([`schemas/theme.ts`](../packages/invitation-core/src/schemas/theme.ts)) form a closed
vocabulary: 8 colours (hex only), heading/body/accent font _pairs_ (one Latin + one Arabic font
from the catalog), base size, type-scale ratio, heading weight, radius, border width, density,
ornament level and per-section background/text colours.

Precedence (lowest → highest):

```text
1. Engine base theme        BASE_THEME (complete)
2. Template defaults        manifest.theme.defaults
3. Template preset          manifest.theme.presets[invitation.theme.preset]
4. Customer overrides       invitation.theme.tokens, filtered by manifest.theme.customizable
```

Customer overrides outside the template's `customizable` paths are dropped with a diagnostic, so
a template can protect its design (Floral, for example, lets customers change colours, the
heading and accent fonts, decoration and sections, but not spacing or shape).

Output is **one declaration block of CSS custom properties** on the invitation root (~30
`--el-*` variables, inherited by everything below) plus `data-ornament`/`data-density`
attributes. Templates only ever read `var(--el-*)`. Locale-specific typography (font-stack order,
letter-spacing, line height) is applied while generating variables and never overrides tokens.

**Safety.** Every leaf is an enum, bounded number or normalised hex colour, so no customer text
reaches CSS. The serialiser additionally refuses any variable name or value containing
`; { } < > \` or comments (defence in depth). Fonts are chosen by id from a catalog, never by raw
`font-family` strings.

**Accessibility.** Text, muted text and on-primary colours are checked against WCAG AA 4.5:1;
`accent` against 3:1 (large text / UI). Customer palettes produce warnings; template defaults and
presets that fail are rejected at registration.

## Internationalisation and RTL

- Locales are defined in [`localization/locales.ts`](../packages/invitation-core/src/localization/locales.ts)
  with direction, script and native numbering system. The Gregorian calendar is pinned in every
  Intl tag (`ar-u-ca-gregory-nu-arab`), because some Arabic regional locales default to the Islamic
  calendar. Customers can choose Arabic-Indic or Latin digits.
- Message catalogs (`messages/en.ts`, `messages/ar.ts`) are separate from rendering code. Templates
  can rephrase engine messages and add `template.*` keys; registration verifies every supported
  locale translates every key with matching placeholders.
- `translateParts` returns literal and value parts so adapters wrap interpolated user values in
  `<bdi>`. An English name in an Arabic sentence (or the reverse) cannot reorder the line. User
  paragraphs render with `dir="auto"`.
- `<html lang dir>` is set per invitation (each invitation route has its own root layout).
- All template CSS uses logical properties (`inline`/`block`, `start`/`end`), so layouts mirror
  rather than merely right-align. [`scripts/check-logical-css.mjs`](../scripts/check-logical-css.mjs)
  fails the lint step on physical `left`/`right` usage.
- Arabic typography: font stacks put the Arabic face first for Arabic invitations (digits and
  punctuation match), letter-spacing is forced to 0 (it breaks cursive joining), line height is
  taller, and templates disable synthetic italics under `[dir='rtl']`.
- Artwork in a scene's corners changes sides in Arabic, so templates also mirror the drawing itself
  (`.corner:dir(rtl) .ornament`).

### The site's own language

The site (`apps/web`) has its own language, apart from any invitation's:

- **Words** live next to where they are shown, as `{ en, ar }` pairs (`Words`, `lib/language.ts`).
  Client components pick one with `useSay()`, server components render `<T en ar />`, and server
  actions answer with both, so a message on screen changes with the page.
- **Addresses**: the homepage and the examples have one per language (`/` and `/ar`,
  `/showcase/floral` and `/ar/showcase/floral`), prerendered from `app/(showcase)/[lang]` through the
  rewrites in `next.config.ts`. First visits follow `Accept-Language`. Every other page has one
  address and follows the `everlune-language` cookie (`lib/server/language.ts`).
- **The switch** (`components/language`) turns the page in place, so what people typed and their
  place on it stay. `turn.ts` runs it in a view transition: moonlight spreads from the button while
  the parts marked `data-glide` cross to their new side (`app/language-turn.css`). Weak devices and
  visitors who prefer less motion get a short fade.
- **An invitation's language** is the draft's `language`. It sets the document's locale, its own
  words, the guest's photo and the message that goes with it.
- Pictures of Arabic invitations are captured like the English ones, with `--language ar`, and ship
  with the site (`public/previews/ar`). The Arabic tours are site photos.

## Rendering and hydration model (Next.js)

- Invitation routes are **statically generated** at build time (`generateStaticParams`); unknown
  slugs render on demand. A guest's personal link (`/i/[slug]/[guest]`) is rendered on every visit,
  so removing it takes effect at once. Layout, metadata, viewport and page share one pipeline run per request
  via React `cache()`.
- Templates are synchronous React Server Components. Their only JavaScript is a few small client
  islands: `Countdown`, the scroll-world helpers (`WorldSnap`, `WorldSleep`, `WorldFocus`), the RSVP sheet (`RsvpForm`,
  whose labels load on first use), the gift button (`GiftButton`, whose sheet loads the same way) and the template's opening (Floral's envelope, Deco's doors…
  and music, with its CSS injected by the island rather than the page stylesheet). Each opening is
  a script of its own (`shared/opening/lazy-opening.tsx`): Next bundles the islands of every
  template together, so otherwise each guest would download all seven.
- `Countdown`'s server render and first client render are identical placeholders (no clock reads, no ICU-dependent strings), so hydration can never
  mismatch and nothing shifts. Ticks align to minute boundaries (seconds only when enabled) and
  pause while the tab is hidden.
- Scroll reveals use CSS scroll-driven animations (`animation-timeline: view()`). They need no
  JS and degrade gracefully (unsupported browsers just show the content).
  The engine root disables all motion for `prefers-reduced-motion` and for the customer's
  `motion: 'none'`.
- Motion uses `transform`, `opacity` and `clip-path`, but nothing above the fold fades in, and text is
  never at rest half faded. Measurement showed why. Hero entrances that
  faded in from 0 delayed LCP to 2.8–3.3 s on Lighthouse mobile (0.9–1.1 s after the change),
  because a hidden element doesn't count as painted. Scroll-driven fades rest wherever the user
  stops scrolling, which left text semi-transparent and failing contrast (found by Lighthouse's
  axe run). E2e tests assert that the hero is fully opaque on first paint and that reveals
  settle; axe audits run with motion on.
- Only the rendered template's implementation and CSS are loaded. Implementations sit behind a
  dynamic `import()` per template. CSS needs more care: bundlers attach a module's imported CSS
  to every route that can _reach_ it, and the invitation route can reach every template (it
  picks one at request time). Measured on the first build, every invitation linked all three
  templates' stylesheets (the project then shipped three), a cost that would grow with each template added. So template CSS
  Modules are compiled ahead of time with Lightning CSS (the compiler Next uses, same browser
  targets) into a typed class map plus a `stylesheet` the implementation carries. `InvitationView`
  emits it as a React 19 hoisted `<style href precedence>`: inlined into `<head>`, once, only on
  pages rendering that template. Each new template therefore costs other invitations nothing. Inlining also
  removes a render-blocking request, which suits invitation traffic (mostly first visits, one
  page). The cost is that the CSS also appears in the RSC payload, as with Next's own
  `inlineCss`. Numbers are in [PERFORMANCE.md](./PERFORMANCE.md). Verified by the conformance
  suite and the e2e budget test.
- Images go through `InvitationImage`: intrinsic dimensions, responsive `srcset` from the Next
  optimiser (AVIF/WebP), lazy loading except the hero (`fetchpriority="high"`, which React 19
  also hoists as a `<link rel="preload">`).
- Fonts are self-hosted via `next/font` (no runtime third-party requests), with metric-adjusted
  fallbacks, `unicode-range` subsets and no preloading (each invitation uses 2–4 of the 15 fonts in the catalog).

## The site: accounts, editor, payments and guests

`apps/web` is also the product around the engine. The modules are in `apps/web/lib/server`:

- **Storage** (`platform/`): Cloudflare D1 for data and Workers KV for photos on the deployed
  Worker and in `next dev`. `next start`, the e2e tests and offline development use a SQLite and
  filesystem stand-in in `apps/web/.data`, which applies `apps/web/migrations` automatically. The
  cloud database is migrated with `pnpm --filter @everlune/web db:migrate`.
- **Accounts** (`auth.ts`, `google.ts`, `email-codes.ts`): Google, or a six-digit code sent by email
  through Resend (`email.ts`). Both prove the address, so they open the same account. A code works
  once, for ten minutes and five tries, only in the browser that asked for it, and sending is
  limited per visitor, per inbox and per day. A session is a random 256-bit token in an httpOnly
  cookie, and only its SHA-256 is stored. It lasts 30 days after the last visit to a page with the
  account menu, which asks `/api/session` to renew it. Someone who ticks "Remember this device" when
  asking for a code can sign in there with the address alone for 90 days (`remembered-devices.ts`):
  the right code leaves a second random token in that browser, tied to the account and stored the same
  way. Typing the address anywhere else always asks for a code. Signing out keeps the device
  remembered; "My invitations" can forget it, or end every sign-in and forget every device.
- **Welcome email** (`welcome.ts`, `welcome-email.ts`): sent after signing in, by Google or a code,
  once in a lifetime for an address. The table keeps only a SHA-256 of it. It opens on the design
  they last chose to create with. Codes and welcomes share Resend's 100 emails a day
  (`RESEND_DAILY_LIMIT` with a bigger plan), so welcomes stop at 60% of them and wait for that
  person's next sign-in. Its pictures are drawn by `scripts/make-welcome-images.mjs`.
- **Checkout** (`payments.ts`, `paymob.ts`, `referrals.ts`, `checkout.ts`): one order per attempt,
  priced on the server. A payment counts only when Paymob reports a settled transaction for that
  exact amount. Applying it is idempotent, and it unlocks the invitation in the same transaction.
  InstaPay (`instapay.ts`) cannot confirm a transfer, so the customer only claims one
  (`instapay_claims`); the account in `INSTAPAY_APPROVER_EMAIL` checks the bank and approves it at
  `/account/payments`, which completes the order exactly like a card payment. While a transfer is
  being checked its order is the account's only one, at its price.
  A referral code can discount the price, and a 100% code skips the payment provider.
  `referral_codes.uses_left` limits how many orders may use a code (NULL: no limit); each order takes
  one when it is paid, not when the code is typed.
- **Where customers come from** (`lib/attribution.ts`, `funnel.ts`): a link's `utm_source`,
  `utm_campaign` or `ref` (a referral code, applied at checkout), or the referring site, is kept in
  a first-party cookie and stored on the order. The steps before a payment are counted per day and
  source, with nothing about the visitor. `pnpm stats` reports both.
- **The guest link** (`components/InvitationCredit.tsx`): the "Made with Everlune" line at the end of a
  published invitation, unless the couple turned it off (`settings.credit`). It leads to the
  homepage with the same design and the guests' discount (`GUEST_OFFER`).
- **Editor and publishing** (`invitations.ts`, `lib/editor/`): the editor saves a draft, which
  `to-invitation.ts` turns into a validated invitation document for the chosen design (light or
  dark). Publishing makes it live at `/i/<slug>` without waiting for any AI. The editor then asks
  `/api/portrait` for the AI childhood portrait (`portrait.ts`, Cloudflare Workers AI), made from
  the two private childhood photos, which joins the published invitation when it is ready. The
  draft remembers which photos it is awaited of (`childhood.awaited`), so a visit that ends early
  is finished by the next one, even if the draft's photos changed. An invitation without a story
  has no place for a portrait, so none is painted.
- **Editing limits** (`lib/editor/edit-rules.ts`): one payment covers one wedding. Names lock 7 days
  after the first publish, and editing closes when the published wedding day ends at the venue.
  Saving, publishing and uploads check this on the server, against the published document; read a
  draft through `currentDraft`, which applies it. Only the ads permission can still be withdrawn. Invitations
  paid for before migration 0011 have `unlimited_edits = 1`; set it by hand to lift the limits for a
  couple who asks for a correction, then set it back to 0.
- **Guests** (`rsvps.ts`, `rsvp-endpoint.ts`): replies from the RSVP sheet, shown in the couple's
  guest list at `/account/guests/[id]` with totals, search, filters and a CSV export.
- **Personal invitations** (`guest-invitations.ts`, `signing.ts`, `components/invite/`): at
  `/account/invite/[id]` the couple names a guest and gets `/i/<slug>/<name>-<random>`, which shows
  the same invitation, greets the guest and carries a seal with the couple's signature. Each one is
  signed with Ed25519 over the invitation, link, name and time (the key pair is made on first use
  and kept in `settings`), and the signature is checked on every visit; a link that fails, or was
  removed, leads to the general invitation. The photo to send is drawn on a canvas in the couple's
  browser (`draw-card.ts`, `card-art.ts`: one look per design), so the Worker renders no images.
  Only the wide version, for link previews, is uploaded (`/api/guest-cards`). Its stamp says what it
  was drawn from: the server refuses one drawn from an older invitation or signature and answers
  with the current one, link previews fall back to the general picture while a stored photo is out
  of date, and it is drawn again when the couple next sends it. A photo whose picture or fonts did
  not load is never stored. A wrong name is put right by a new invitation in place of the old. A handwritten
  signature is stored as pen strokes (`lib/invite/ink.ts`).
- **Gift ideas** (`gift-endpoint.ts`, `lib/ai/gift-ideas.ts`): a couple who offers them picks what
  they love in the editor, and the invitation's last scene gets a button that opens a sheet, like the
  RSVP's. After publishing, a language model on Cloudflare Workers AI (Gemma 4) writes fifteen
  ideas for each of the nine answers a guest can give (`gift-lists.ts`, table `gift_ideas`), so
  the sheet shows five at once with no wait. Lists are written again when the wishes change. A
  guest whose list is missing gets a live answer (`gift-endpoint.ts`), and the missing lists are
  written after it. The wishes stay on the server, and the model never gets the couple's
  names. Workers AI's free allowance is shared with the childhood portraits, so writing
  ahead is limited per invitation and per day, and live answers per guest too.
- **Site photos** (`site-photos.ts`): example and showcase photos live in KV, not in the
  repository, and are managed with `pnpm photos`. Template artwork stays in
  `apps/web/public/templates`.

## Security and data integrity

- Validation on every render; malformed data never reaches templates.
- Text: NFC-normalised, trimmed, length-bounded, control characters and bidi override characters
  rejected (Trojan-Source-style spoofing), rendered only through React escaping. The one
  `dangerouslySetInnerHTML` is the shared pre-paint opening script, built from a JSON-escaped
  storage key and no customer text.
- URLs: outbound links must be `https:` without credentials; media must be root-relative (no `..`,
  no protocol-relative) or `https:`. RSVP `mailto:`/`tel:`/WhatsApp links (still supported by the
  engine; the editor uses the built-in form) are built by code with encoded values.
- RSVP replies (`POST /i/[slug]/rsvp`): same-origin check, an 8 KB body cap, a honeypot field and
  a rate limit. Each reply is keyed by a random token that the guest's browser keeps, and only
  its SHA-256 is stored. Replies close when the celebration ends. The couple's CSV export starts
  with a byte-order mark and escapes spreadsheet formulas.
- Personal invitations: names lose control and bidi characters, links end in six random characters,
  and only the owner of a published invitation can create, remove or change anything. An uploaded
  photo must be a JPEG of the exact size, and creating and storing are limited per day (storing for
  the whole site too, as the store's daily writes are shared). The signing key is in the same
  database as the invitations: signatures catch altered rows and forged links, not someone who can
  read and write the whole database.
- Gift ideas (`GET /i/[slug]/gifts` for the written lists, `POST` for a live one): the `GET` only
  reads, and the `POST` has the same origin check and body cap (`json-post.ts`).
  Guest and couple text reaches the model as data in a JSON message, and its answer is parsed,
  bounded and rendered as plain text.
- Remote images are not proxied through our optimiser (that would make it an open proxy).
- Errors: public pages map error codes to generic bilingual copy (404 for missing, 500 for
  invalid); details go to server logs only. An e2e test asserts nothing leaks.
- Headers: CSP (`frame-ancestors 'none'`, same-origin resources), `nosniff`, strict referrer
  policy, permissions policy, no `X-Powered-By`. See limitations in [PERFORMANCE.md](./PERFORMANCE.md#known-limitations).

## Key decisions

| Decision                              | Rationale                                                                                                                                      |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| TypeScript 6.0 (not 7)                | TS 7 (native port) is `latest`, but `typescript-eslint` and the Next ESLint plugin support `<6.1`. Revisit when the lint toolchain catches up. |
| ESLint 9 (not 10)                     | `eslint-plugin-jsx-a11y` does not support ESLint 10 yet; accessibility linting was judged more valuable.                                       |
| Zod for schemas                       | One definition gives runtime validation + static types. It runs only on the server, so it adds nothing to the client bundle.                   |
| Core generic over implementation type | Keeps the core framework-free; another renderer (e.g. an email/HTML-string adapter) can reuse registry and pipeline unchanged.                 |
| Intl-only time-zone math              | No tz database dependency; Temporal-compatible disambiguation for DST gaps/overlaps; tested.                                                   |
| CSS variables on one root element     | Single declaration block, inherited; no per-component style objects; theme switches without re-rendering.                                      |
| Multiple root layouts                 | Correct `<html lang dir>` per invitation without client JS. Requires `experimental.globalNotFound` for unmatched URLs.                         |
| Turborepo                             | Caches `typecheck`/`lint`/`build` per package and runs them in parallel; cheap to remove if it ever stops paying for itself.                   |
| No project references                 | Packages are not emitted, so references add configuration without benefit.                                                                     |
