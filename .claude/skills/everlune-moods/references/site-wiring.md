# Offering a template or mood on the site (`apps/web`)

The site reads its designs from one list, so most of it follows a new entry by itself. **Existing drafts, invitations and URLs must keep working.**

## The list of designs

`apps/web/lib/showcase-templates.ts`

- Add the id to `TEMPLATE_IDS`. The light and dark styles (`moodsOf`), the `/showcase/[id]` and `/embed/[id]` routes, the light/dark switcher, the editor's Look step and `/create?template=<id>&mode=dark` all follow from it.
- Add a `TEMPLATES` entry: `name`, a one-line `description` (shown on the homepage and in the editor) and what `light` and `dark` look like.
- Add its `TOUR_VERSION`.
- `DEFAULT_SHOWCASE_TEMPLATE` stays `'floral'` unless the user says otherwise.

A draft stores the design in `template` (`lib/editor/draft.ts`), where an unknown or missing value falls back to Floral. Never remove an id that customers may have used.

## Copy that counts the designs

Some copy says "seven designs": `components/landing/LandingPage.tsx`, `app/(site)/create/page.tsx`, `app/(site)/checkout/page.tsx`, plus `README.md` and `docs/`. Find it with `grep -rni "seven" apps/web/app apps/web/components README.md docs`. The price stays the same unless the user says otherwise.

## Homepage

`components/landing/LandingPage.tsx`

- The cards and the phone read `TEMPLATES`; no code changes.
- Cards use `previewOf(id, mood)` → `/showcase-photos/previews/<style>.webp`. The phone's arrows go through every template: each needs `<id>-envelope.webp` (`openingOf`) and `<id>-tour-v<n>.mp4` (`tourOf`), with its version in `TOUR_VERSION` (`lib/showcase-templates.ts`).
- Showcase photos live in the cloud (Workers KV `everlune-media`), not in the repo. Generate them locally with the dev server running:
  ```bash
  node scripts/capture-showcase-previews.mjs --templates <id>,<id>-dark   # writes apps/web/.site-photos/…
  node scripts/record-showcase-tour.mjs --template <id> --out apps/web/.site-photos/showcase-photos/previews/<id>-tour-v1.mp4   # production server; ~6 MB
  node scripts/capture-showcase-previews.mjs --language ar --templates <id>,<id>-dark   # writes apps/web/public/previews/ar (committed)
  node scripts/record-showcase-tour.mjs --language ar --template <id> --out apps/web/.site-photos/showcase-photos/previews/<id>-tour-ar-v1.mp4
  node scripts/site-photos.mjs upload apps/web/.site-photos              # outward-facing: ask the user first
  ```
  Uploading publishes files to the user's Cloudflare account, so ask before running it. Mind the user's limited data quota: report sizes.

## Template assets (local, committed)

`apps/web/public/templates/<id>/`: `preview.jpg` (1200×900, from `node scripts/capture-template-previews.mjs --templates <id>`) plus any raster ornaments. The scaffold copies Floral's files as placeholders, so replace them.

## Moods

To add a preset (only a new mood):

- widen `Mood` and `ShowcaseTemplateId`, and add the style in `moodsOf` (`lib/showcase-templates.ts`)
- widen `mood` in the draft (`lib/editor/draft.ts`, with `.catch`) and `parseLook`
- map mood to preset in `to-invitation.ts`
- add a `Choice` in `LookStep` and a blurb
- add the preview images

If the switcher has more than two moods, design it for phones (icons only on phones, so add an icon to the `icon` union).

## Guest photo (personal invitations)

The photo a couple sends each guest is drawn on a canvas in the invitation's own design
(`apps/web/components/invite/card-art.ts`). A new template needs:

- an entry in `ART` (paper and ornament) and in `SHAPES` (the shape of the couple's picture); typecheck
  asks for both. Give `frame` and `photoShape` a case only if the design has its own border.
- `apps/web/public/templates/<id>/emblem.webp`, shown when the couple has no photo. **Nothing fails
  without it**: the card is only empty there, so check a sample without a photo.
- a look at `/account/invite/<id>` with a long name and an Arabic one, in both moods.

## Tests and fixtures

- `apps/web/e2e/helpers.ts`: add `'<id>'` to `TEMPLATES`. The accessibility, scroll-world, invitation, opening, showcase, weak-devices and performance-budget specs then cover it with every preview sample.
- Visual baselines are kept for Floral only (`VISUAL_TEMPLATES` in `e2e/visual.spec.ts`), because they are large. Don't add the new template's, and never update Floral's.
- `e2e/showcase.spec.ts`: it loops over `TEMPLATES`; adjust only what the new design changes.
- `e2e/opening.spec.ts`: it covers every template in `TEMPLATES`; add what is special to the new opening. If its button label differs, add it to the helpers.
- `e2e/create.spec.ts`: one path that picks the new template and checks the published invitation renders `[data-template="<id>"]`.
- `packages/fixtures`: preview samples set `template: { id }`, but the `/preview/<template>/<sample>` routes override the template, so no new samples are needed.
