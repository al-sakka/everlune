# New template checklist

Copy this into your task list and tick each item.

## Setup

- [ ] Concept agreed: id, English and Arabic names, opening idea, light and dark palettes, fonts, ornament vocabulary, motion personality
- [ ] Read `docs/TEMPLATE_DEVELOPMENT.md`, `docs/SCROLL_WORLD.md`, and Floral's `template.tsx`, `scenes.tsx`, `world.ts`, `opening.tsx`
- [ ] Shared opening modules exist in `src/shared/opening/` (moved once; Floral unchanged and green)
- [ ] Scaffolded with `scripts/scaffold-template.mjs`; registered in `registry.ts`; `pnpm test` green on the untouched clone

## Template (`packages/invitation-templates/src/templates/<id>/`)

- [ ] Manifest: id, version, names and descriptions (en and ar), preview image, Floral's sections, customizable and message keys, colour-role comment
- [ ] Default colours plus a `dark` preset, contrast passing; no hard-coded colours in the CSS
- [ ] Fonts from the catalog (or a new font added to the catalog, `lib/fonts.ts` and the e2e font list)
- [ ] Ornaments redrawn, symbol ids `everlune-<id>-*`, `currentColor`, ornament levels respected
- [ ] `world.ts`: own motion vocabulary, boxes for landscape and portrait, transitions; pacing no faster than Floral
- [ ] `scenes.tsx`: same scene ids, covers, when and beats; all content per parity.md; `RsvpAction`; one `h1`; hero `priority`
- [ ] Cinema layer redesigned (or kept), full-motion only, `aria-hidden`
- [ ] Opening redesigned, keeping all 14 behaviours in opening.md
- [ ] Raster assets in `apps/web/public/templates/<id>/` (placeholders replaced)
- [ ] No `TODO(everlune-moods)` left; no reference to Floral left in the new folder's code or comments (`grep -rni floral src/templates/<id>`)

## Site (`apps/web`)

- [ ] Showcase styles (light and dark); the switcher changes moods within a template
- [ ] Draft `template` field with `.catch('floral')`; `to-invitation` uses it; LookStep cards; Review step; editor tests
- [ ] Create and checkout copy no longer hard-codes Floral
- [ ] Homepage blurbs and previews (captured; upload only with the user's approval)
- [ ] e2e: `TEMPLATES`, showcase, opening, create; visual baselines for the new template only

## Verify

- [ ] styles, format, lint, typecheck, unit tests
- [ ] Full e2e on a preview-enabled production build, budgets included
- [ ] Manual WebKit iPhone and desktop pass: both moods, both locales, opening, fast scroll, RSVP, closing, static mode, console clean
- [ ] Temporary files and servers I started are cleaned up; nothing committed unless asked
