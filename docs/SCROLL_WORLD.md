# Scroll-World engine

The Scroll-World engine turns an invitation into a continuous, cinematic experience driven by
native scroll: scenes with a moving camera, layers on depth planes, choreographed entrances and
exits, and hand-overs in which two scenes share the stage. It is configuration-driven: a
template describes its world as data, and the engine compiles that data into CSS scroll-driven
animations, which the browser plays against the scroll position. There is no video,
and JavaScript only paces the scrolling (see _Paced scrolling_ below).

The engine knows nothing about weddings. Scenes, layers, cameras and beats are generic; the
templates decide what a scene shows.

```
scroll position ─▶ progress (0…1) ─▶ active scene(s) ─▶ camera per plane ─▶ layer states ─▶ frame
     native          view-timeline       timeline           compiled CSS        compiled CSS
```

## Where the code lives

| Package                | Path                                        | Role                                                                                                                            |
| ---------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `invitation-core`      | `src/scroll-world/schema.ts`                | Zod schema for definitions (`defineScrollWorld`), types                                                                         |
|                        | `src/scroll-world/timeline.ts`              | Pure timeline: scene layout, overlaps, beats, progress ↔ scroll, rest points                                                    |
|                        | `src/scroll-world/camera.ts`                | Pure motion model: camera interpolation, plane depth, presets, layer states                                                     |
|                        | `src/scroll-world/easing.ts`                | Named cubic-bézier curves shared by CSS and the JS model                                                                        |
|                        | `src/scroll-world/compile.ts`               | Definition + timeline → CSS custom properties (numbers only)                                                                    |
|                        | `src/scroll-world/css.ts`                   | The engine stylesheet (`SCROLL_WORLD_CSS`): cinematic and static modes                                                          |
| `invitation-react`     | `src/world/*`                               | `ScrollWorld`, `Scene`, `Plane`, `Layer`, `Photo`, `planWorld`, and the client islands: `WorldSnap`, `WorldSleep`, `WorldFocus` |
| `invitation-templates` | `src/templates/<id>/world.ts`, `scenes.tsx` | Each template's world and scene components                                                                                      |

Core stays framework-free: everything up to `compile.ts` is plain TypeScript and can be sampled
in tests, previews or a future non-React renderer. React only maps compiled variables onto
elements.

## Model

### Timeline

Scroll is measured in **screens** (viewport heights). Scenes are laid end to end, and each
overlaps the next by its `transition.length`. During the overlap both scenes are on stage:

```
opening  [==========]
couple           [=============]        overlap = opening.transition.length
story                        [=======]
         0                            total
```

- `length`: base screens. `perBeat` adds screens per beat for data-driven content. The last scene
  ends as soon as it is at rest and all of it has arrived, so no scroll is left with nothing to see.
- Overlaps are capped at 75 % of the shorter neighbour, so every scene keeps time of its own.
- Global progress `p = position / total`. The world element is `total + 1` screens tall, and the
  sticky stage spans exactly `total` screens of scroll (the CSS `contain` view-timeline range).
- `rest` is the scene-local time at which the scene is composed. `sceneRestTime` moves it out of
  the hand-overs. `layerRestTime` gives the moment one layer is fully on stage in a given
  composition; keyboard focus scrolls there.

The timeline is resolved per invitation (`planWorld`). Scenes whose sections are absent are
skipped, and beat counts come from the data: one per story page, milestone, programme chunk or
gallery photo. Resolution is deterministic, and the same context always yields the same markup.

### Camera and planes

Each scene has a camera move `{from, to, ease}` with `x` and `y` (percent of the stage), `zoom`
and `rotate`. Every `Plane` applies it scaled by its depth (`settings.depth`):

| Plane    | Default depth | Use                                                      |
| -------- | ------------- | -------------------------------------------------------- |
| `back`   | 0.45          | backdrops and monograms; moves least                     |
| `mid`    | 1             | content                                                  |
| `front`  | 1.6           | foreground ornaments and petals; moves most (parallax)   |
| `screen` | 0             | fixed to the screen: frames, headings that must not move |

Translation is mirrored in right-to-left documents (`--sw-dir: -1`), so a camera that pans
"forward" pans towards the inline end in both languages.

### Layers

A layer is a positioned element of a scene:

```ts
{
  id: 'photo-1',
  box: {                                   // centre x/y and width in stage %, h or aspect
    landscape: { x: 29, y: 42, w: 19, aspect: 0.78 },
    portrait:  { x: 50, y: 34, w: 58, aspect: 0.8 },
  },
  enter: {                                 // per-composition choreography
    landscape: { preset: 'slide-start', from: 0.3, to: 0.5, amount: 14 },
    portrait:  { preset: 'rise', from: 0.32, to: 0.44 },
  },
  exit:  { portrait: { preset: 'drop', from: 0.6, to: 0.68 } },
  drift: { landscape: { y: -2 }, portrait: { zoom: 0.03 } },   // continuous Ken Burns
  beats: { from: 0.05, to: 0.95, overlap: 0.2 },               // repeated per data item
  hide: 'portrait',                                            // optional
}
```

- **Positions** are logical: `x` is measured from the inline-start edge, so layouts mirror in
  Arabic.
- **Motion presets**: `fade`, `rise`, `drop`, `slide-start`, `slide-end`, `zoom-in`,
  `zoom-out` (opacity plus movement), and the clip reveals `reveal-up`, `reveal-down`,
  `reveal-start`, `reveal-end`, `iris`. A layer's entrance and exit compose, because they are
  nested wrappers.
- **Beats** repeat a layer for each data item. Beat _i_ of _n_ owns a slice of the window, and
  neighbouring slices overlap so one beat leaves as the next arrives. A layer's enter, exit and
  drift are relative to its slice. When the scene is the world's last, its final beats skip their
  exit, so the page never ends on an empty scene. `Layer` takes `beat` and, when a scene has several kinds of
  beats, `of`.
- **Drift** travels from −½ to +½ of its values over its window, so the rest pose is the middle.
  Never combine it with a `reveal-*` entrance: the reveal clips to the layer's resting box, so the
  drifting content loses an edge (the scroll-world suite checks this).

### Transitions

`transition` on a scene describes the hand-over **to the next scene**. Both sides are animated
over the overlap window, on "shot" wrappers around each scene:

| Type       | Outgoing                                                | Incoming                                                  |
| ---------- | ------------------------------------------------------- | --------------------------------------------------------- |
| `dissolve` | fades out late                                          | fades in early (no dip to a blank frame)                  |
| `zoom`     | camera pushes through it (scale up to `strength`, fade) | arrives from depth                                        |
| `pan`      | slides out towards the inline start                     | slides in from the inline end                             |
| `rise`     | lifts away and fades                                    | rises from below                                          |
| `veil`     | cut at the midpoint                                     | cut at the midpoint (for scenes that draw their own veil) |

`origin` sets the zoom's focal point, for example the couple's names.

## Compilation and runtime

`compile.ts` emits only numbers, percentages, easing functions and fixed clip shapes:

| Element | Variables                                                                                                         |
| ------- | ----------------------------------------------------------------------------------------------------------------- |
| world   | `--sw-screens`                                                                                                    |
| scene   | `--sw-s`, `--sw-e` (window, % of progress), `--sw-pre`, `--sw-post`                                               |
| shot    | `--sw-t-a`, `--sw-t-b`, `--sw-t-zoom`, `--sw-t-zoom-in`, `--sw-t-travel`, `--sw-t-ox`, `--sw-t-oy`                |
| plane   | `--sw-c{x,y,z,r}{0,1}`, `--sw-ce`; portrait `--sw-pc…`, `--sw-pce`                                                |
| layer   | box `--sw-l*` / `--sw-p*`, enter `--sw-in-*` / `--sw-pin-*`, exit `--sw-out-*` / `--sw-pout-*`, drift `--sw-dr-*` |

Customer content never reaches CSS: definitions are template code validated by Zod, and the only
data-driven values are counts. A test asserts that every emitted value matches a strict
numeric/easing pattern.

`SCROLL_WORLD_CSS` turns the variables into animations against one named view-timeline on the
world element:

```
.sw-world   (view-timeline: --sw-world; height: (total + 1) × 100svh; overflow: clip)
└ .sw-stage (position: sticky; 100dvh; container: sw-stage / size)
  └ section.sw-scene      window + flow displacement
    └ .sw-shot (out) └ .sw-shot (in)      hand-over choreography
      └ .sw-set           template background and type (arrives with the scene)
        └ .sw-plane       camera × depth
          └ .sw-layer     box (container units)
            └ .sw-out └ .sw-in └ .sw-drift └ content
```

Wrappers render only when used, so a still plane or a layer with no motion adds no animation.

**Flow displacement.** Before its window, a scene is translated exactly as far below the stage
as there is scroll left to reach it, and after its window it moves up with the page. Off-window
scenes therefore sit where they would in ordinary document flow. Native lazy-loading gets real
look-ahead (gallery photos load as their scene approaches), browsers cull off-screen scenes, and
focus scrolling behaves as on a normal page.

**Compositions.** The stage is a size container. Below an aspect ratio of 0.8 the `portrait`
boxes, cameras, motions and drifts apply. This is a container query, not a device check, so a
narrow desktop window gets the phone composition too.

**Paced scrolling.** `WorldSnap` turns a swipe, a wheel gesture or a key into a glide to the next
stop: a scene's or a content layer's rest point. Dialogs and anything marked `data-sw-free` keep
native scrolling. On weak devices `timed-glide.ts`, a chunk only they download, plays the glide as
timed animations.

**Keyboard focus.** A tiny client island (`WorldFocus`) listens for `focusin`. It scrolls to the
focused element's layer rest point (`data-sw-at`, per composition), so a focused link is never
mid-fade. It is inactive in the static presentation.

**Sleeping scenes and photos.** Another island (`WorldSleep`) keeps only the scenes around the
guest alive (`data-sw-asleep` on the others) and starts loading photos about three screens ahead.
Weak devices also get a lighter rendering (`data-sw-lite`). See
[Weak devices](PERFORMANCE.md#weak-devices).

## Presentations: cinematic and static

The mode is chosen in CSS, so there is no flash and no hydration step:

- **Cinematic** requires `@supports (animation-timeline: view()) and (container-type: size)`,
  `prefers-reduced-motion: no-preference`, a viewport at least `30rem` tall (this also excludes
  landscape phones and 200 % zoom) and `data-sw-motion="full"` (the invitation has not opted out
  of motion).
- **Static** is the default. Each scene is a full-height section in normal flow showing its
  composition at rest: every layer, every beat, no animation. It is used for reduced motion,
  older browsers, no-JS-and-no-support, short viewports and print.

Without JavaScript the cinematic presentation still runs (it is pure CSS). Only the islands
need hydration: countdown values, paced scrolling, sleeping scenes, keyboard focus, the reply and
gift sheets, and the opening.

## Responsive composition and photos

- Type is sized in container units (`cqi`, `cqb`) with `clamp()` floors for readability on
  360×640 phones. Long names step down with `data-length` (`nameLength`).
- Long text is paged, not shrunk: story paragraphs are split at sentence boundaries into beats
  (`pageText`), and programmes are chunked.
- `Photo` fills its layer with `object-fit: cover` anchored on the image's focal point
  (`objectPosition`), or `fit="contain"` to show a whole photograph at its own proportions.
  Gallery photos use `contain`, so faces are never cropped. A missing photo renders the
  template's fallback (a monogram or ornament) or nothing, so there is never an empty frame.

## Performance rules

- Animate only `transform`, `translate`, `scale`, `rotate`, `opacity` and `clip-path` on
  wrappers. Never animate layout.
- The opening scene is composed at progress 0: no `enter` on layers that hold the h1, date or
  venue (LCP and contrast). The integration suite enforces this.
- Images: the opening photo uses `priority`, and everything else is lazy. Flow displacement keeps
  lazy-loading effective.
- Keep decoration light: a handful of CSS/SVG petals, no filters or blur over large areas.

See [PERFORMANCE.md](PERFORMANCE.md) for measurements.

## Creating a new template (no engine changes)

New Everlune templates must keep Floral's sections, scenes and behaviour and change only the
opening, colours, elements, positioning, animations and fonts. Follow the
[`everlune-moods` skill](../.claude/skills/everlune-moods/SKILL.md), which builds on the steps
below.

1. **Manifest.** Copy `packages/invitation-templates/src/templates/floral/` and edit
   `manifest.ts` (sections, theme, messages).
2. **World.** Write `world.ts` with `defineScrollWorld({ id, version, settings, scenes })`.
   Give each scene `length`, `camera`, `transition` and layers with landscape and portrait boxes.
   Validation fails at import time if anything is inconsistent.
3. **Scenes.** In `scenes.tsx`, write one component per scene. Each renders
   `<Scene scene={scene} className=…>` with `<Plane depth>` children, and `<Layer id>` inside
   those for every positioned element. Use `Photo` for images and `beat` for repeated content.
   Register them:
   ```ts
   export const scenes: readonly WorldScene[] = [
     { id: 'opening', covers: ['hero'], Component: Opening },
     { id: 'story', covers: ['story'], beats: (s) => s.story?.milestones.length ?? 0, Component: Story },
     …
   ];
   ```
   `covers` must include every section in the manifest; `validateReactTemplate` checks this.
   `when` picks between alternative compositions (for example with or without a hero photo).
4. **Implementation.** In `template.tsx`:
   `defineReactTemplate({ stylesheet, Frame, world: { definition, scenes } })`. `Frame` renders
   the single `<main>`.
5. **Styles.** Write `<id>.module.css` and run `pnpm --filter @everlune/invitation-templates
styles`.
6. **Register** a lazy `load` entry in `registry.ts`.
7. **Verify** in `/preview/studio`: switch language and device, outline layers, jump between
   scenes and scrub. The conformance, integration (no blank frames, composed opening, settled
   ending, layers inside the stage) and e2e suites pick the template up automatically.
