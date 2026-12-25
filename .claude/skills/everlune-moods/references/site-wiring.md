# Offering a template or mood on the site (`apps/web`)

Today the site sells one template (Floral) in two moods. The site code assumes that in a few places. The first new template removes these assumptions. **Existing drafts, invitations and URLs must keep working.**

Find every remaining assumption with:

```bash
grep -rn -i "floral" apps/web --include=*.ts --include=*.tsx --include=*.mjs | grep -v node_modules
```

## Showcase styles

`apps/web/lib/showcase-templates.ts`

- Extend `ShowcaseTemplateId` with `'<id>' | '<id>-dark'`.
- Add `ShowcaseStyle` entries: `{ id: '<id>', template: '<id>', label: 'Light', name: '<Name> · Light', icon: 'sun' }` and `{ id: '<id>-dark', template: '<id>', preset: 'dark', label: 'Dark', name: '<Name> · Dark', icon: 'moon' }`.
- Once there is more than one template, the switcher in `components/showcase/TemplateSwitcher.tsx` must switch **moods within the current template**, not across templates. Group styles by `template` (add a helper such as `moodsOf(template)`), and keep `keepNextEnvelopeClosed()` before navigating.
- `DEFAULT_SHOWCASE_TEMPLATE` stays `'floral'` unless the user says otherwise.
- Routes `/showcase/[id]` and `/embed/[id]` read this list. Check their `generateStaticParams` and metadata pick the new ids up.

## Editor (the create form)

- `lib/editor/draft.ts`: add `template: z.enum(['floral', '<id>']).catch('floral')` next to `mood`. The `.catch` keeps old saved drafts valid. Add it to the empty draft too. If the template has moods beyond light/dark, widen `mood` the same way (`.catch('light')`).
- `lib/editor/to-invitation.ts`: replace the constant `TEMPLATE_ID` with `draft.template`. The theme stays `mood === 'dark' ? { preset: 'dark' } : {}` (or a map from mood to preset). Search for other users of `TEMPLATE_ID`.
- `lib/editor/steps.ts`: the Look step `owns: ['mood', 'template']`, with a template-neutral description.
- `components/editor/steps.tsx` `LookStep`: one card per template (name plus blurb), each with the same light/dark `Choice`s using `/showcase-photos/previews/<style>.webp`. Remove "More templates are on their way" if appropriate. It must work at 320 px: cards stack, tap targets ≥ 44 px, inputs ≥ 16 px.
- `lib/editor/editor.test.ts`: add cases where `template` is missing or unknown (falls back to floral), and where `<id>` with dark gives the right template and preset.
- `/create?template=<id>&mode=dark` (`createHref`) should preselect the template and mood if the create page reads those parameters. Check `app/(site)/create/page.tsx` before relying on it.
- Review step (`components/editor/ReviewStep.tsx`): show the chosen template name.

## Copy that names Floral

`app/(site)/create/page.tsx` (eyebrow "Floral · price"), `app/(site)/checkout/page.tsx` (description and `item`), `lib/editor/steps.ts`. Make them follow the chosen template, or make them neutral. The price stays the same unless the user says otherwise.

## Homepage

`components/landing/LandingPage.tsx`

- Add a `STYLE_BLURBS` entry per style id.
- Cards use `previewOf(id)` → `/showcase-photos/previews/<style>.webp`. The phone's arrows go through every template: each needs `<id>-envelope.webp` (`openingOf`) and `<id>-tour-v<n>.mp4` (`tourOf`), with its version in `TOUR_VERSION` (`lib/showcase-templates.ts`).
- Showcase photos live in the cloud (Workers KV `everlune-media`), not in the repo. Generate them locally with the dev server running:
  ```bash
  node scripts/capture-showcase-previews.mjs --templates <id>,<id>-dark   # writes apps/web/.site-photos/…
  node scripts/record-showcase-tour.mjs --template <id> --out apps/web/.site-photos/showcase-photos/previews/<id>-tour-v1.mp4   # production server; ~6 MB
  node scripts/site-photos.mjs upload apps/web/.site-photos              # outward-facing: ask the user first
  ```
  Uploading publishes files to the user's Cloudflare account, so ask before running it. Mind the user's limited data quota: report sizes.

## Template assets (local, committed)

`apps/web/public/templates/<id>/`: `preview.jpg` (1200×900, from `node scripts/capture-template-previews.mjs --templates <id>`) plus any raster ornaments. The scaffold copies Floral's files as placeholders, so replace them.

## Moods

To add a preset (only a new mood):

- add the `ShowcaseStyle` entry
- widen `mood` in the draft (with `.catch`)
- map mood to preset in `to-invitation.ts`
- add a `Choice` in `LookStep` and a blurb
- add the preview images

If the switcher has more than two moods, design it for phones (icons only on phones, so add an icon to the `icon` union).

## Tests and fixtures

- `apps/web/e2e/helpers.ts`: add `'<id>'` to `TEMPLATES`. The accessibility, visual, scroll-world, invitation and performance-budget specs then cover it with every preview sample.
- Visual baselines: create them **only for the new template**: `npx playwright test visual --grep <id> --update-snapshots`. Never update Floral's baselines.
- `e2e/showcase.spec.ts`: add the new styles' links, mood switching within the template, and `/create?template=<id>`.
- `e2e/opening.spec.ts`: add a block for the new opening (first visit shows it, a reload doesn't, `?to=` greeting escaped, Arabic, reduced motion skips it). If its button label differs, add it to the helpers.
- `e2e/create.spec.ts`: one path that picks the new template and checks the published invitation renders `[data-template="<id>"]`.
- `packages/fixtures`: preview samples set `template: { id }`, but the `/preview/<template>/<sample>` routes override the template, so no new samples are needed.
