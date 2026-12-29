# What a new template may change, and how

Each of the six things that may differ, with the rules for changing it safely.

## Manifest

File: `src/templates/<id>/manifest.ts` (pure data, imported eagerly; no imports besides types).

- `id`: kebab-case, unique, the folder name. `version: '1.0.0'`.
- `name` and `description` in **both** `en` and `ar`. Write real Arabic, not a transliteration. Ask the user if unsure.
- `previewImage`: `/templates/<id>/preview.jpg`, 1200×900, with descriptive `alt`. Generate it with `scripts/capture-template-previews.mjs --templates <id>` (see site-wiring).
- `sections`, `customizable`, the message keys and `supportedLocales`: copy them exactly from Floral (see parity.md).
- Document the colour roles in the doc comment, as Floral does: which token paints which element.

### Colours

Eight tokens: `background`, `surface`, `text`, `textMuted`, `primary`, `onPrimary`, `accent`, `border`. Registration enforces contrast against background **and** surface:

- `text`, `textMuted` ≥ 4.5:1
- `onPrimary` on `primary` ≥ 4.5:1 (the RSVP button)
- `accent` ≥ 3:1, and **only** for decoration or large type (≥ 24 px)

**Every colour in the CSS derives from tokens** (`var(--el-color-*)`, `color-mix(in oklab, …)`). With no hard-coded hex values, a preset recolours the whole template, including the RSVP sheet, which copies these variables.

Moods: `presets.dark` is required, because the site's moon switch uses it. Floral's dark preset is "the same garden at night", the same identity re-lit. Do the same. In dark, raise the ornament opacity or use lighter strokes if the art disappears. Extra presets (like Floral's `lavender`, `sage`) are optional.

### Fonts

`typography: { heading, body, accent: { latin, arabic }, headingWeight, scale }`. Choose only from `FONT_CATALOG` in `packages/invitation-core/src/themes/fonts.ts`. Current ids: cormorant-garamond, playfair-display, lora, jost, great-vibes, amiri, ibm-plex-sans-arabic, aref-ruqaa.

To add a font, it must be on Google Fonts (served by `next/font`, self-hosted at build time, no runtime requests):

1. Add it to `FONT_CATALOG`, with family, script, fallback stack and weights.
2. Add it to `apps/web/lib/fonts.ts`. The map is typed `Record<FontId, …>`, so a missing entry fails typecheck. Load only the weights you use; budgets are 160 KB of latin fonts and 240 KB with Arabic.
3. Add its id to the "every catalog font variable is defined" list in `apps/web/e2e/invitation.spec.ts`.

Arabic needs an Arabic face for every role. Script or display faces need generous line-height and must not clip ascenders or descenders. Users have caught a clipped "d" before, so check long names (`en-long-names`, `ar-long-names` samples) and `data-length` sizing.

## Elements (ornaments)

File: `ornaments.tsx`. The pattern: art is drawn once as SVG `<symbol>`s in `OrnamentDefs` (ids `everlune-<id>-<name>`, unique per template), then reused via `<svg><use href>` components (`ornament('key')`). This keeps HTML small; the HTML budget is 40 KB compressed per invitation.

- Use `currentColor` or token-driven colours, never fixed fills. Use `--el-ornament-opacity` for intensity, and respect `decoration.ornament` (`none`/`subtle`/`rich`), which is customisable.
- Decorative = `aria-hidden`, and on a `decor` layer. Pure-motion pieces (particles, passing branches) use `only="cinematic"`.
- Front-plane particles (Floral: 4 petals) use a constant count exported from `world.ts`. Keep it small (≤ 6) for phones.
- Raster art (like Floral's `rings.webp`) goes in `apps/web/public/templates/<id>/` as WebP (≤ about 30 KB each, with width and height set). Background and ornament images stay local; only customer and example photos go to the cloud.

## Positioning

File: `world.ts` (`defineScrollWorld`). For each scene: `length`, `rest`, `perBeat`, `camera` (landscape/portrait), `transition`, and for each layer `box: { landscape: {x,y,w,…}, portrait: {…} }` (centre-based percentages of the stage).

- Change boxes freely, and keep both compositions. Portrait is a 9:19.5 iPhone first. Check 320×568 (SE 1st gen), 375×667, 390×844, 430×932, and landscape 1366×768 and 1920×1080.
- Content stays inside the stage horizontally, and text never overlaps text or photos at rest. Users have reported overlaps before, so check every beat.
- Photo frames: change the shape (arch, oval, window, polaroid, circle, diamond…) via CSS, keeping `object-fit: cover` and the `Photo` `sizes` roughly equal to the frame's rendered width.
- Use the same layer ids in `scenes.tsx` and `world.ts`. Rename them in both, or the world throws.

## Animations

- Motion helpers at the top of `world.ts` (Floral: `fadeIn`, `rise`, `bloom`, `floatAway`, `fadeOut`, `zoomThrough`, `descend`, `petals`, `branches`). Write your own vocabulary (e.g. `unveil`, `orbit`, `shimmer`), built from engine presets (see `docs/SCROLL_WORLD.md`).
- Scene `transition`: zoom, dissolve, pan, rise or veil. Vary them between scenes for rhythm.
- **Pacing is user-tuned.** Keep Floral's `length`, `rest` and `perBeat` values as the starting point. Users asked for scenes that are slow enough to read and never skipped when scrolling fast. Don't shorten rests on content scenes.
- The cinema layer (`cinema.tsx`/`cinema.module.css`: curtain, vignette, grain, light leak, out-of-focus particles) is free to redesign. Keep it `aria-hidden`, full-motion only, behind `@supports (animation-timeline: view())`, and gate heavy effects (blur focus pulls) behind `(pointer: fine)` as Floral does. Keep `data-sw-lens` on the lens and its moving parts in `i` and `::after`, so weak devices can leave them out (`e2e/weak-devices.spec.ts` checks it).
- Only `transform`/`opacity`/`clip-path` per frame. Never JS scroll handlers for animation.

## CSS rules (enforced)

- Template CSS: `<id>.module.css`, `cinema.module.css`. Island CSS: `*.island.css`. After any change, run `pnpm --filter @everlune/invitation-templates styles`. Lint fails on stale generated files.
- Logical properties only (`margin-inline`, `inset-block-start`, `text-align: start`…). Enforced by `pnpm lint:css`.
- Read classes as `styles.x`. Generated `.styles.ts` maps are typed, so a typo is a type error.
- Mirror ornaments in RTL where direction matters (`:dir(rtl)` / `[dir='rtl']`), never the text.
- The template stylesheet is **inlined into the HTML**, so it counts toward the 40 KB compressed HTML budget, together with the markup, the SVG symbols and the RSC payload. Floral's Arabic sample sits at about 39.6 KB, so a new template must be no heavier than Floral. Prefer reusing patterns over adding rules, keep island CSS in `*.island.css`, and lazy-load anything only needed after a tap. External stylesheets have their own 20 KB budget.
