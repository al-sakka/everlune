# Engine API

Public API of `@everlune/invitation-core` (framework-independent) and
`@everlune/invitation-react` (React adapter). Everything listed is exported from the package
root; anything else is internal. The one exception is `@everlune/invitation-react/guest-name`, a
subpath so that openings and the site can use it without the rest of the adapter.

## Quick start

```ts
import { createRenderPipeline, isNotFoundError } from '@everlune/invitation-core';
import { InvitationView } from '@everlune/invitation-react';
import { templateRegistry } from '@everlune/invitation-templates';

const pipeline = createRenderPipeline({
  registry: templateRegistry,
  resolveImage: myImageResolver,              // optional; default serves originals
  calendarUrl: (id) => `/i/${id}/calendar.ics`, // optional
  onStage: (stage, ms) => metrics.timing(`pipeline.${stage}`, ms), // optional
});

const result = await pipeline.load(source, 'layla-and-omar');
if (!result.ok) {
  if (isNotFoundError(result.error)) return notFound();
  log(result.error);                // code, message, issues, cause — server-side only
  return genericErrorPage();
}
const { context, template } = result.value;
return <InvitationView context={context} template={template} />;
```

## Pipeline

### `createRenderPipeline<TImpl>(options): RenderPipeline<TImpl>`

| Option         | Type                                         | Purpose                                                |
| -------------- | -------------------------------------------- | ------------------------------------------------------ |
| `registry`     | `TemplateRegistry<TImpl>`                    | Template lookup and lazy loading                       |
| `resolveImage` | `ImageResolver`                              | Maps `ImageAsset` → `{ src, srcSet? }` (optimiser/CDN) |
| `calendarUrl`  | `(invitationId) => string`                   | Populates `details.calendarUrl`                        |
| `rsvpUrl`      | `(invitationId) => string \| undefined`      | Where the reply form posts; none: nothing is saved     |
| `giftsUrl`     | `(invitationId) => string`                   | Populates `context.giftsUrl` when `gifts` is set       |
| `onStage`      | `(stage: PipelineStage, durationMs) => void` | Observability hook                                     |
| `now`          | `() => number`                               | Clock for timings only (default `Date.now`)            |

`RenderPipeline<TImpl>`:

- `prepareContext(input: unknown, options?) → Result<{ context, manifest }, InvitationError>`:
  every synchronous stage. Use it for metadata, diagnostics and calendar export (no template code
  loaded).
- `prepare(input, options?) → Promise<Result<{ context, manifest, template }, InvitationError>>`:
  also loads the template implementation.
- `load(source: InvitationSource, id, options?)`: `source.load(id)` then `prepare`.
  Missing → `INVITATION_NOT_FOUND`; throwing source → `SOURCE_FAILED`.

`PrepareOptions.templateOverride: { id, version? }` renders with another template (preview tooling).

`InvitationSource` is `{ load(id: string): Promise<unknown> }`. Return `undefined` when absent.

### Errors

`InvitationError` has `code`, `message` (internal), `issues` (validation paths) and `cause`.

| Code                         | Meaning                                              | Suggested HTTP |
| ---------------------------- | ---------------------------------------------------- | -------------- |
| `INVITATION_NOT_FOUND`       | Source returned nothing                              | 404            |
| `SOURCE_FAILED`              | Source threw                                         | 500/503        |
| `INVALID_INVITATION`         | Schema validation failed (`issues` lists paths)      | 500            |
| `TEMPLATE_NOT_FOUND`         | Unknown template id                                  | 500            |
| `TEMPLATE_VERSION_NOT_FOUND` | No version matches the pin                           | 500            |
| `LOCALE_NOT_SUPPORTED`       | Template does not support the invitation's locale    | 500            |
| `TEMPLATE_REQUIREMENT_UNMET` | Template `requiredContent` missing (e.g. hero image) | 500            |
| `TEMPLATE_LOAD_FAILED`       | Loader threw or implementation failed validation     | 500            |

`TemplateContractError` (thrown at registration or first load) lists every contract problem in
`problems`.

### Diagnostics

`context.diagnostics: Diagnostic[]` holds non-fatal findings: `{ severity: 'info' | 'warning', code, message, path? }`.
Codes: `SECTION_UNSUPPORTED`, `SECTION_REQUIRED_ADDED`, `SECTION_REQUIRED_FORCED_VISIBLE`,
`THEME_PRESET_UNKNOWN`, `THEME_CUSTOMIZATION_REJECTED`, `THEME_LOW_CONTRAST`.

## Registry

```ts
const registry = createTemplateRegistry<ReactTemplate>({
  validateImplementation: validateReactTemplate,
});
registry.register({ manifest, load: () => import('./template').then((m) => m.default) });
registry.resolve('floral', '2'); // Result<TemplateManifest, InvitationError>
await registry.load(manifest); // memoised; failures are not cached
registry.list(); // TemplateSummary[] (latest version of each, by id)
registry.versions('floral'); // ['2.1.0', '2.0.0'] (newest first)
```

## Validation and schemas

- `validateInvitation(input: unknown) → Result<Invitation, InvitationError>`
- `validateManifest(input: unknown) → TemplateManifest` (throws `TemplateContractError`)
- Schemas: `invitationSchema`, `sectionSchema` (+ one per section type), `themeTokensSchema`,
  `themePatchSchema`, `templateManifestSchema`, `imageAssetSchema`, primitives (`text()`,
  `slug`, `isoDate`, `timeOfDay`, `timeZone`, `hexColor`, `httpsUrl`, `mediaSource`, `email`,
  `phone`, `semver`, `versionSpec`).
- Types: `Invitation`, `InvitationInput` (pre-defaults), `Section`, `SectionOf<T>`,
  `TemplateManifest`, `TemplateManifestInput`, `ThemeTokens`, `ThemePatch`, `ImageAsset`.

## Theme

- `BASE_THEME`, `mergeTheme(base, ...patches)`, `filterPatch(patch, rules)`
- `resolveTheme(manifest, invitationTheme, localeDefinition) → { theme: ResolvedTheme, diagnostics }`
- `themeToCssVariables(tokens, localeDefinition) → CssVariables`,
  `serializeCssVariables(vars) → string` (for non-React renderers)
- `checkContrast(tokens)`, `contrastRatio(a, b)`, `relativeLuminance(hex)`,
  `MIN_TEXT_CONTRAST` (4.5), `MIN_LARGE_TEXT_CONTRAST` (3)
- `FONT_CATALOG`, `FONT_IDS`, `LATIN_FONT_IDS`, `ARABIC_FONT_IDS`: hosts must define each font's
  `cssVariable`
- `THEME_PATHS`: valid `customizable` entries

## Localisation

- `SUPPORTED_LOCALES`, `LOCALE_DEFINITIONS`, `intlLocaleTag(locale, numerals)`
- `getFormatters(locale, numerals)`: `dateLong`, `dateMedium`, `dateParts`, `time`, `number`
- `translate(catalog, key, values?)`, `translateParts(...)`, `placeholdersOf(message)`
- `ENGINE_MESSAGES`, `MESSAGE_KEYS`
- `wallClockToEpochMs(date, time, timeZone)`, `timeZoneOffsetMs(epochMs, timeZone)`

## Rendering helpers

- `buildCalendarFile(context, { url?, uidDomain? }) → string`: RFC 5545, deterministic
- `rsvpHref(action, emailSubject)`, `mapSearchUrl(name, address)`
- `resolveImage(asset, resolver)`, `passthroughImageResolver`

## React adapter (`@everlune/invitation-react`)

| Export                                                             | Kind                    | Notes                                                                                                                                                                 |
| ------------------------------------------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `InvitationView({ context, template, footer?, guest?, overlay? })` | server component        | Root with `lang`, `dir`, CSS variables, `data-*`; renders Frame + sections. `guest`: the name a personal invitation greets. `overlay`: host content above every scene |
| `guestName()`, `tidyGuestName(raw)`, `GUEST_NAME_MAX`              | helpers (`/guest-name`) | Who the page is for (`guest`, else `?to=`), and how a guest's name is cleaned and bounded                                                                             |
| `defineReactTemplate(t)`                                           | helper                  | Type inference for `{ Frame, sections, stylesheet? }`                                                                                                                 |
| `TemplateStylesheet`                                               | type                    | `{ id, css }` emitted once into `<head>` as a hoisted `<style>`; `id` must be content-hashed                                                                          |
| `ReactTemplate`, `SectionProps<T>`, `FrameProps`                   | types                   | The template implementation contract                                                                                                                                  |
| `validateReactTemplate(manifest, impl)`                            | function                | Pass to `createTemplateRegistry({ validateImplementation })`; also checks the stylesheet id and rejects `</style` in CSS                                              |
| `InvitationImage`                                                  | server component        | `image`, `sizes` (required), `priority?`, `className?`                                                                                                                |
| `Message`                                                          | server component        | Localised message with `<bdi>`-isolated values                                                                                                                        |
| `Paragraphs`                                                       | server component        | Safe multi-line user text                                                                                                                                             |
| `Countdown`                                                        | **client island**       | `targetEpochMs`, `intlLocale`, `showSeconds`, `labels`, `classNames?`                                                                                                 |
| `countdownLabels(context)`                                         | function                | Serialisable labels for `Countdown`                                                                                                                                   |
| `RsvpForm`                                                         | **client island**       | `action`, `labels`, `deadline?`, `buttonClassName?`; the sheet loads when the guest reaches for the button                                                            |
| `rsvpLabels(context)`                                              | function                | Serialisable labels for the `RsvpForm` button                                                                                                                         |
| `GiftIdeas`                                                        | server component        | `context`, `className?`, `main?`; the gift button, or nothing when the couple offers no ideas                                                                         |
| `remainingTime`, `countdownPhase`, `nextTickDelay`                 | functions               | Pure countdown math                                                                                                                                                   |

## Scroll-World engine

Full guide: [SCROLL_WORLD.md](./SCROLL_WORLD.md).

### Core (`@everlune/invitation-core`)

| Export                                                                        | Purpose                                                                      |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `defineScrollWorld(input)`                                                    | Validates a definition (Zod) and applies defaults; throws on invalid input   |
| `scrollWorldDefinitionSchema`, `sceneSchema`, `layerSchema`, …                | Schemas, for tooling                                                         |
| `resolveTimeline(definition, instances)`                                      | Lays out scenes `{scene, beats}` → `Timeline` (`TimelineError` on bad input) |
| `progressAt`, `scrollTopFor`                                                  | Scroll position ↔ global progress                                            |
| `localTime`, `globalProgress`, `scenesAt`, `beatWindow`                       | Timeline queries                                                             |
| `sceneRestTime`, `layerRestTime`, `restProgress`                              | When a scene or a layer is fully composed                                    |
| `cameraAt`, `planeCamera`, `planeDepth`, `projectPoint`                       | Camera model                                                                 |
| `layerStateAt`, `isVisibleAt`, `presetHiddenState`, `motionFor`               | Layer motion model (per composition)                                         |
| `worldVars`, `sceneVars`, `transitionStyle`, `planeVars`, `layerStyle`        | Compiler: CSS custom properties                                              |
| `SCROLL_WORLD_CSS`, `PORTRAIT_BELOW`, `CINEMATIC_SUPPORTS`, `CINEMATIC_MEDIA` | Engine stylesheet and its conditions                                         |
| `EASINGS`, `ease`, `easingCss`, `cubicBezier`                                 | Named easing curves                                                          |

### React (`@everlune/invitation-react`)

| Export                                  | Purpose                                                                      |
| --------------------------------------- | ---------------------------------------------------------------------------- |
| `ReactTemplate.world` (`TemplateWorld`) | `{ definition, scenes: WorldScene[] }`; rendered by `InvitationView`         |
| `WorldScene`                            | `{ id, covers, when?, beats?, Component }`                                   |
| `ScrollWorld`                           | Renders a world (used by `InvitationView`; emits the engine stylesheet once) |
| `Scene`, `Plane`, `Layer`, `Photo`      | Scene building blocks                                                        |
| `planWorld(world, context)`             | Deterministic scene selection and timeline for an invitation                 |
| `SCROLL_WORLD_STYLESHEET_ID`            | Content-hashed id of the engine stylesheet                                   |

`validateReactTemplate` checks worlds too: the definition is valid, scene ids exist and are
unique, and every manifest section is covered.
