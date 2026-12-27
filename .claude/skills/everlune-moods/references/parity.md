# Floral parity contract

Every new template mirrors Floral's narrative, scene by scene. Use `packages/invitation-templates/src/templates/floral/scenes.tsx` and `world.ts` as the source of truth. If Floral changes later, follow Floral, not this file.

## Sections (manifest)

```ts
sections: {
  order: ['hero', 'couple', 'story', 'countdown', 'details', 'schedule', 'location', 'gallery', 'rsvp', 'closing'],
  required: ['hero'],
  allowReorder: false,
},
customizable: ['colors', 'typography.heading', 'typography.accent', 'decoration', 'sections'],
messages: { en: { 'template.hero.invite', 'template.closing.farewell' }, ar: { … } }  // same two keys
supportedLocales: ['en', 'ar'],
```

The editor (`apps/web/lib/editor/to-invitation.ts`) builds invitations for this exact section set. A template that drops, adds or reorders a section breaks customer invitations.

## Scenes (registration)

The `<id>Scenes` array must have **the same ids, `covers`, `when` and `beats`, in the same order**:

| id              | covers            | when                                   | beats                                                                            |
| --------------- | ----------------- | -------------------------------------- | -------------------------------------------------------------------------------- |
| `opening`       | hero              | `!s.hero?.image`                       | —                                                                                |
| `opening-photo` | hero              | `Boolean(s.hero?.image)`               | —                                                                                |
| `couple`        | couple            | `Boolean(s.couple?.intro)`             | —                                                                                |
| `couple-brief`  | couple            | `Boolean(s.couple && !s.couple.intro)` | —                                                                                |
| `story`         | story             | —                                      | `storyPages(s.story).length + milestones.length` (`STORY_PAGE = 340` characters) |
| `countdown`     | countdown         | —                                      | —                                                                                |
| `celebration`   | details, location | —                                      | —                                                                                |
| `schedule`      | schedule          | —                                      | `ceil(items / SCHEDULE_PAGE)` (`SCHEDULE_PAGE = 4`)                              |
| `gallery`       | gallery           | —                                      | `ceil(images / 2)`                                                               |
| `invitation`    | rsvp, closing     | —                                      | —                                                                                |

Each scene id in `world.ts` must have a definition with matching layer ids. `defineScrollWorld` throws if a scene renders a layer id the world doesn't define, or if `covers` misses a manifest section.

## Content each scene must render

Decorative layers (`decor`, `only="cinematic"`) are free: rename them, add some, remove some. **Content layers** carry the copy and photos. Keep their content, markup semantics and shared components; you may rename their ids (and the matching `world.ts` entries), restyle them and reposition them.

| Scene                   | Content (keep)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Free to redesign                                                    |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| opening / opening-photo | `eyebrow` → `<p><Message id="hero.eyebrow"/>`; `names` → the page's **only `<h1>`** with `<CoupleNames nameClassName joinerClassName/>` and `data-length={nameLength(context)}`; `invite` → `<Message id="template.hero.invite"/>`; `meta` (when `showDate`/`showVenue`) with `<time dateTime={event.isoDate}>` and `<bdi>` venue; `tagline` with `dir="auto"`; hero `Photo` with **`priority`** (the only prioritised image on the page)                                                                                                                    | Photo frame shape (Floral: arch), glow, wreath, branches, particles |
| couple / couple-brief   | heading (`h2`, `couple.title`); `intro` paragraphs (couple only); per partner: `Photo` with `fallback` initial letter, `h3` with `<bdi>{fullName}</bdi>`, `family` (`dir="auto"`), `bio`                                                                                                                                                                                                                                                                                                                                                                     | Photo frame (Floral: oval), halo, vine                              |
| story                   | heading; `childhood` photo (when present); text pages as beats (`beat={index} of={pages.length}`); milestones `<ol>` with photo **or** a decorative stand-in, `<bdi>` label, `h3` title (`dir="auto"`), text; the `-solo` id variants when pages or milestones are missing                                                                                                                                                                                                                                                                                   | Window shapes, path art, bud stand-in                               |
| countdown               | heading; `<Countdown targetEpochMs intlLocale showSeconds labels={countdownLabels(context)} classNames/>`; date line with `<time>`                                                                                                                                                                                                                                                                                                                                                                                                                           | Ring art, numeral styling                                           |
| celebration             | heading (`details?.title ?? location?.title ?? ''`); **when** card: `<dl>` with date (`<time>`), time, dress code, notes, calendar link (`download`); **where** card: `h3` location title (only when both sections exist), venue `<bdi>`, `<address>`, directions, map link with `externalLinkProps(mapUrl)`                                                                                                                                                                                                                                                 | Card shape, layout of the two cards                                 |
| schedule                | heading; `<ol start={index*4+1}>` per beat, items with `<time dateTime={item.time}>`, title, description (`dir="auto"`)                                                                                                                                                                                                                                                                                                                                                                                                                                      | Stem line, timeline styling                                         |
| gallery                 | heading (screen plane, so it stays put while photos pass); images alternating two layer ids (`window-a`/`window-b`) by beat `floor(index/2)`                                                                                                                                                                                                                                                                                                                                                                                                                 | Frame shapes, the alternation's positions                           |
| invitation              | `reply` (when rsvp): `h2` `rsvp.title`, message, deadline `<Message id="rsvp.deadline">`, **`<RsvpAction context rsvp className={styles.button} giftClassName={styles.pill}/>`** (it adds the gift ideas button); without rsvp, when `context.giftsUrl`, the same `reply` layer holds only **`<GiftIdeas context className={styles.button} main/>`**; `closing`: `<footer>` with a decorative image (`alt=""`, width and height, lazy), message, `<Message id="template.closing.farewell"/>`, signature `closing.signature ?? <CoupleNames/>` (`dir="auto"`) | Garland, closing illustration (Floral: rings.webp)                  |

## Shared building blocks (use, don't fork)

From `@everlune/invitation-react`: `Scene`, `Plane`, `Layer`, `Photo`, `Message`, `Paragraphs`, `Countdown`, `countdownLabels`. From `../../shared`: `CoupleNames`, `RsvpAction`, `externalLinkProps`, `initials`, `nameLength`, `pageText`, `chunk`.

- **RSVP**: always `RsvpAction` → `RsvpForm` (the native-dialog sheet, demo mode on examples, saved status line). Style only the trigger, via `className={styles.button}`. The sheet takes the theme variables from `[data-template]`, so it matches every template automatically. Never rebuild the form.
- **Photos**: always `Photo` with a correct `sizes`, roughly the frame's width on each composition (`(min-aspect-ratio: 4/5) <landscape>vw, <portrait>vw`). Frames can change shape, but must keep the photo `object-fit: cover` and look intentional for portrait **and** landscape photos.
- **Headings**: exactly one `h1` (names). Scene titles are `h2`; people, milestones and card titles are `h3`. Floral prefixes `h2` with a decorative divider via `Heading`. Your own `Heading` can use a different ornament, or none.

## Frame (template.tsx)

Keep this shape and swap the pieces:

```tsx
<main className={`${styles.page} ${cinemaPageClass}`}>
  {envelope ? <OpeningGate storageKey={storageKey} /> : null}   // pre-paint script, motion === 'full' only
  <OrnamentDefs />                                               // SVG <symbol>s, once per page
  <Lens context={context} />                                     // film layer, full motion only, aria-hidden
  {children}
  <Opening storageKey envelope names initials date labels />     // client island
</main>
```

`openingLabels` keeps the same message keys (`opening.*`, `music.*`). Exactly one `<main>`.

## Motion and fallbacks

- The template must work in **static mode** (reduced motion, old browsers, short viewports): content layers render in reading order, decorations with `only="cinematic"` disappear, and the opening never blocks.
- Below aspect ratio 0.8 the **portrait** composition applies. Every layer needs `box.landscape` **and** `box.portrait`, and the scroll-world tests check that content stays on stage horizontally in both.
- Every content layer must be fully visible before a neighbouring scene covers it, and the stage is never empty (enforced by `tests/scroll-world.test.tsx`).
- `WorldSnap` (in invitation-react) snaps between beats. Don't fight it with your own scroll handlers.
