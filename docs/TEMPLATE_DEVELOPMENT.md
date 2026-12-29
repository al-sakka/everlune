# Developing a template

This guide covers the engine side of adding a template. Nothing in `invitation-core` or
`invitation-react` changes: you create one folder and add one registry entry. Offering it to
customers (examples, editor, homepage) then takes a few changes in `apps/web`.

Use [`templates/floral/`](../packages/invitation-templates/src/templates/floral) as the
reference implementation. New Everlune templates must keep Floral's sections, scenes and
behaviour; the [`everlune-moods` skill](../.claude/skills/everlune-moods/SKILL.md) lists exactly
what may change and walks through the site wiring.

## 1. Create the folder

```text
packages/invitation-templates/src/templates/garden/
├── manifest.ts          # pure data — no React, no CSS imports
├── template.tsx         # default export: the ReactTemplate (Frame + sections)
├── sections.tsx         # one component per section type you support
├── garden.module.css    # all styling, via engine CSS variables (you edit this)
├── garden.styles.ts     # generated: typed class-name map
└── stylesheet.ts        # generated: compiled, minified CSS + content-hashed id
```

Template components never import `.css` files. A bundler attaches imported CSS to every route
that can reach the module, and the invitation route can reach every template, so a CSS import
would make every invitation download your stylesheet. Instead, `pnpm dev` runs a watcher
(`scripts/build-styles.mjs`) that compiles each `*.module.css` with Lightning CSS into the two
generated files. Run `pnpm --filter @everlune/invitation-templates styles` to generate them
once. Commit them; `pnpm lint` fails if they are stale. The opening's CSS
(`*.island.css`) is compiled the same way, into `*.island.ts`, and injected by its island.

Keep `manifest.ts` free of React and CSS imports. Manifests are imported eagerly for listings;
the implementation must stay behind the lazy loader.

## 2. Write the manifest

```ts
import type { TemplateManifestInput } from '@everlune/invitation-core';

export const gardenManifest: TemplateManifestInput = {
  id: 'garden', // stable forever; stored on invitations
  version: '1.0.0', // immutable release; bump for visual changes
  name: { en: 'Garden', ar: 'حديقة' },
  description: { en: '…', ar: '…' },
  previewImage: { src: '/templates/garden/preview.jpg', width: 1200, height: 900, alt: '…' },
  supportedLocales: ['en', 'ar'],
  sections: {
    order: ['hero', 'story', 'details', 'location', 'rsvp'], // what you implement, default order
    required: ['hero'], // only derivable types: hero, countdown, details, location
    allowReorder: false, // true = respect the invitation's section order
  },
  requiredContent: [], // e.g. ['hero.image'] for a photo-led design
  theme: {
    defaults: { colors: {/* … */}, typography: {/* … */} },
    presets: { dusk: { name: { en: 'Dusk', ar: 'غسق' }, tokens: { colors: {/* … */} } } },
    customizable: ['colors.accent', 'typography.heading', 'decoration'],
  },
  messages: {
    en: { 'template.hero.kicker': 'Join us' },
    ar: { 'template.hero.kicker': 'انضموا إلينا' },
  },
};
```

Rules enforced at registration (you get a `TemplateContractError` listing _every_ problem):

- `id` is kebab-case, `version` is `MAJOR.MINOR.PATCH`, `previewImage.alt` is non-empty.
- `sections.order` has no duplicates; `required` ⊆ `order` and contains only derivable types.
- `customizable` entries are real theme paths (`colors`, `colors.primary`, `typography.heading`,
  `sections.hero`, …). Anything not listed is locked.
- Template messages: keys are `template.*` (new copy) or existing engine keys (rephrasing, e.g.
  `section.story.title`). Every supported locale must translate every `template.*` key, with
  identical placeholders. Engine-key overrides must keep the engine's placeholders.
- **Contrast**: defaults and every preset are merged onto the base theme and checked. `text`,
  `textMuted` (on background) and `onPrimary` (on primary) need 4.5:1; `accent` needs 3:1. So use
  `accent` only for decoration, borders and large text (≥ 24px), and use `text`/`textMuted` for
  body-size text.

## 3. Implement the sections

> **Scroll-world templates.** The shipped templates render as cinematic scroll-worlds: instead
> of `sections`, the implementation provides `world: { definition, scenes }`. Scenes are
> components built from `Scene`, `Plane`, `Layer` and `Photo`, and their `covers` lists must
> include every manifest section. The step-by-step guide is in
> [SCROLL_WORLD.md, "Creating a new template"](./SCROLL_WORLD.md#creating-a-new-template-no-engine-changes).
> Everything below about data, building blocks and structure rules applies to scene components
> too (with `WorldSceneProps` instead of `SectionProps`). The section form remains supported for
> simple templates.

Each section component receives `{ section, context, index }`, all of it fully resolved data:

```tsx
import { Message, Paragraphs, type SectionProps } from '@everlune/invitation-react';
import styles from './garden.styles'; // generated; a misspelt class is a type error

export function Story({ section }: SectionProps<'story'>) {
  return (
    <section className={styles.section}>
      <h2 className={styles.heading}>{section.title}</h2>
      {section.paragraphs.map((p, i) => (
        <Paragraphs key={i} text={p} />
      ))}
    </section>
  );
}
```

What the engine gives you (see `RenderContext` in
[`models/render-context.ts`](../packages/invitation-core/src/models/render-context.ts)):

- `context.couple.partner1.name` / `.fullName` / `.family`
- `context.event.dateLong`, `.dateParts` (weekday/day/month/year), `.startTimeLabel`,
  `.isoDate` (for `<time dateTime>`), `.venue.name/address/mapUrl`
- per-section data: titles already localised (customer title or default), images resolved,
  deadlines formatted, RSVP `href` + label built, time ranges composed
- `context.messages` for `Message` / `translate`, `context.locale.intlLocale`, `context.document.dir`

Building blocks:

| Need                  | Use                                                                                |
| --------------------- | ---------------------------------------------------------------------------------- |
| Any image             | `InvitationImage` with an accurate `sizes`; `priority` **only** for the hero image |
| Localised copy        | `<Message context id="…" values={…} />` (values are wrapped in `<bdi>`)            |
| The couple's names    | `CoupleNames` from `shared/` (style names and the localised joiner separately)     |
| Multi-line user text  | `Paragraphs` (paragraphs + line breaks, `dir="auto"`, never parses markup)         |
| Single-line user text | `<bdi>` or `dir="auto"`                                                            |
| Countdown             | `<Countdown … labels={countdownLabels(context)} classNames={…} />`                 |
| External links        | `{...externalLinkProps(href)}` (adds `target`/`rel` for https links)               |
| Scroll-world staging  | `Scene`, `Plane`, `Layer`, `Photo` (see SCROLL_WORLD.md)                           |
| Long text / names     | `pageText`, `chunk`, `nameLength`, `initials` from `shared/text`                   |

Structure rules (checked by the conformance suite):

- `Frame` renders exactly one `<main>`; the hero renders the only `<h1>`; sections use `<h2>`.
- Every image has dimensions and alt text; at most one image is high priority.
- No inline event handlers, no `javascript:` URLs, external `target="_blank"` links have
  `rel="noopener noreferrer"`.
- Components are synchronous and pure: no data fetching, no `Date.now()`, no randomness.

## 4. Style with engine variables

Read everything from the theme. Never hardcode colours or fonts:

```css
.heading {
  font-family: var(--el-font-heading);
  font-weight: var(--el-heading-weight);
  font-size: var(--el-step-3);
  color: var(--el-color-text);
  letter-spacing: var(--el-tracking-caps); /* 0 for Arabic: never hardcode tracking */
  line-height: var(--el-line-height-heading); /* taller for Arabic */
}
.hero {
  background: var(--el-section-hero-bg, var(--el-color-background));
}
[data-ornament='none'] .flourish {
  display: none;
}
.flourish {
  opacity: var(--el-ornament-opacity);
}
[dir='rtl'] .script {
  font-style: normal;
} /* no synthetic Arabic italics */
```

Available variables: `--el-color-{background,surface,text,text-muted,primary,on-primary,accent,border}`,
`--el-font-{heading,body,accent}`, `--el-heading-weight`, `--el-step-{n1,0…6}` (modular scale),
`--el-space`, `--el-radius`, `--el-border-width`, `--el-ornament-opacity`,
`--el-tracking-{caps,wide}`, `--el-line-height`, `--el-line-height-heading`,
`--el-section-<type>-{bg,text}` (only when set; always provide a fallback).

Layout rules:

- **Logical properties only**: `margin-inline-start`, `padding-block`, `inset-inline-end`,
  `text-align: start`. `pnpm lint:css` fails on physical `left`/`right`.
- Mobile-first; verify 360px width with the long-name samples.
- Animate only `transform` (and `translate`, `scale`, `rotate`), `opacity` and `clip-path`. Never
  fade in the hero, because a hidden hero delays LCP, and make sure every fade is over by the
  layer's rest point, or text stays semi-transparent when the user stops scrolling. Avoid infinite animations.
- Old-style figures (Cormorant, Playfair) look odd in countdowns: use `font-variant-numeric: lining-nums`.
- Arabic faces usually ship only 400 and 700, and each Arabic weight is ~100 KB. A
  `font-weight: 600` silently downloads the bold file. Under `:lang(ar)`, prefer size or colour for
  emphasis unless the design really needs bold (see the Floral stylesheet).

In `template.tsx`, attach the generated stylesheet:

```tsx
import { stylesheet } from './stylesheet';

export default defineReactTemplate({ stylesheet, Frame, sections: {/* … */} });
```

## 5. Register

Add one entry to [`registry.ts`](../packages/invitation-templates/src/registry.ts):

```ts
{
  manifest: gardenManifest,
  load: () => import('./templates/garden/template').then((module) => module.default),
},
```

That's all the wiring. The preview tool, the conformance suite, the accessibility suite and
the benchmarks discover registered templates automatically. Add the id to `TEMPLATES` in
`apps/web/e2e/helpers.ts` to include it in browser tests.

## 6. Verify

```bash
pnpm dev                                     # http://localhost:3000/preview → pick your template
pnpm vitest run --project invitation-templates   # conformance: every sample × your template
pnpm typecheck && pnpm lint                  # includes the logical-CSS (RTL) check
node scripts/capture-template-previews.mjs --templates garden   # writes your preview image
pnpm test:e2e                                # browser, RTL, axe and visual tests
```

Check at least these samples in the preview tool: `en-classic`, `ar-classic` (RTL),
`en-minimal` (no images, no optional sections), `en-long-names` and `ar-long-names` (overflow),
`en-mixed-direction` (bidi), plus each preset.

## Versioning

Published invitations may pin `template.version` (`"1"` or `"1.0.0"`). Treat a released version
as immutable: changes that alter how existing invitations look need a new version, registered
alongside the old one (`registry.register` accepts multiple versions of the same id).
