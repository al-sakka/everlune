---
name: everlune-moods
description: How to create a new Everlune invitation template ("mood", "design", "style", "theme") next to Floral, or a new light/dark mood of an existing template. Use whenever the user asks to add, design, build, clone or wire up a template/mood/style for the invitations, change what a new template looks like, or offer it on the site (homepage, showcase, editor, checkout).
---

# Creating an Everlune template or mood

Everlune invitations are cinematic, scroll-told websites. **Floral** (`packages/invitation-templates/src/templates/floral/`) is the reference template. It has two moods on the site: light (manifest defaults) and dark (the `dark` preset).

A new template is **Floral with a new skin**. It keeps everything Floral promises guests and couples: the same sections in the same order, the same scenes with the same content, the same beats, the same shared components, the RSVP sheet, accessibility, RTL, budgets and fallbacks. It changes only:

| May differ     | Examples                                                                                                                         |
| -------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| 1. The opening | Floral's wax-sealed envelope → a curtain, a gate, a book cover, a box lid…                                                       |
| 2. Colours     | Manifest `defaults.colors` plus a `dark` preset (and optional extra presets)                                                     |
| 3. Elements    | Ornaments, SVG art, decorative layers, the front-plane particles, the closing illustration                                       |
| 4. Positioning | Layer `box`es (landscape and portrait), camera paths, which plane a decoration sits on, photo frame shapes (arch, oval, window…) |
| 5. Animations  | `enter`/`exit`/`drift` motions, scene `transition`s, `rest`, the opening choreography, the lens/film layer                       |
| 6. Fonts       | `typography` in the manifest, from the font catalog (adding to it if needed)                                                     |

Anything outside this list stays identical to Floral. If the user asks for something outside it (a new section, a different order, a different RSVP flow), point out that it breaks parity and ask before doing it.

**Words.** A _template_ is a folder plus a registry entry, with its own manifest, opening, ornaments, world and CSS. A _mood_ is a theme preset of a template (Floral light = defaults, Floral dark = `presets.dark`). "A new mood of Floral" means only a new preset (step M below). "A new mood/template like Floral but…" means a new template.

## Hard rules

- **Never change Floral's design.** Moving shared code out of Floral is allowed (opening contract, step 1) only if Floral renders byte-for-byte the same and its tests still pass unchanged.
- **Never change the engine** (`invitation-core`, `invitation-react`) to suit one template. If the engine truly lacks something, stop and ask.
- Read `docs/TEMPLATE_DEVELOPMENT.md` and `docs/SCROLL_WORLD.md` before you start. They are the engine's contract; this skill adds the Floral-parity rules on top.
- Read `apps/web/AGENTS.md` before writing Next code in `apps/web`.
- Phones come first: most guests open invitations on an iPhone. Check every scene in WebKit at iPhone sizes (see verification).
- Don't commit unless the user asks. Never add co-author or Claude attribution lines to commits or PRs.
- New dependencies: avoid them. If unavoidable, pick a version at least two weeks old.
- Don't claim something looks or moves right until you've seen it in a real browser.

## Workflow

Do the steps in order and tick off [references/checklist.md](references/checklist.md) as you go.

### 0. Agree on the concept (short)

Get from the user, or propose, the following: id (kebab-case, e.g. `celestial`), English and Arabic names, the opening idea, a palette for light and dark, fonts, the ornament vocabulary and the motion personality. Write it as a few lines in the manifest's doc comment. Don't start without an opening idea and a palette.

### 1. Share the opening contract (first new template only)

Floral's pre-paint script and navigation flag are template-agnostic and **must be one module for every template**. `TemplateSwitcher` sets one flag that every opening island reads. If `src/shared/opening/` doesn't exist yet, move them there first. Follow [references/opening.md § Shared modules](references/opening.md#shared-modules).

### 2. Scaffold from Floral

```bash
node .claude/skills/everlune-moods/scripts/scaffold-template.mjs <id> "<English Name>"
```

This copies Floral into `src/templates/<id>/`, renames the identifiers (`floralWorld` → `<camel>World`, the ornament symbol ids, asset paths, the CSS module), leaves out generated files, points the opening imports at `src/shared/opening/`, copies the public assets as placeholders and builds the styles. The result is a **working clone**: register it (step 3) and every test runs against it right away. Then redesign it piece by piece without breaking it.

The script prints a TODO list. Every item on it must be gone before you finish (`grep -rn "TODO(everlune-moods)" packages apps`).

### 3. Register

Add an entry to `TEMPLATE_ENTRIES` in `packages/invitation-templates/src/registry.ts`: the manifest import plus a lazy `load`. The conformance and scroll-world suites now cover it automatically.

### 4. Manifest: names, colours, fonts

Follow [references/design-surface.md § Manifest](references/design-surface.md#manifest). Keep `sections` **exactly** as Floral's, and keep `customizable` and the `template.hero.invite` / `template.closing.farewell` message keys. Write fresh copy for both locales. Provide a `dark` preset, which the site's moon switch needs. Contrast is checked at registration.

### 5. Elements, positioning, animation

Redesign `ornaments.tsx`, `world.ts`, `<id>.module.css`, `cinema.*` and the scene markup's classes and decorative layers, inside the parity contract in [references/parity.md](references/parity.md). That file lists, scene by scene, what must stay: scene ids, `covers`, `when`, `beats`, content layers, headings, shared components, photo `sizes` and `priority`. Design guidance and constraints are in [references/design-surface.md](references/design-surface.md).

### 6. The opening

Replace the envelope in `opening.tsx`, `opening.island.css` and (optionally) `opening-audio.ts` with the new opening, keeping every behaviour in [references/opening.md](references/opening.md): the pre-paint hide, once per device, showcase on every load, `?envelope`, iframes, reduced motion, the 6 s fallback, the guest name, the accessible open button, music and the scroll cue.

### 7. Site wiring

Offer it on the site: showcase styles, the editor's template and mood choice, the homepage cards, the create and checkout copy, the preview assets, fonts and e2e lists. Follow [references/site-wiring.md](references/site-wiring.md). Existing customer drafts and invitations must keep working, so new draft fields need a `.catch()` default of `'floral'`.

### 8. Verify

Run everything in [references/verification.md](references/verification.md): styles, lint, typecheck, unit tests, the full e2e suite (the new template is added to its lists), performance budgets, and a manual WebKit iPhone pass of both moods in both locales, including opening, every scene, RSVP sheet and closing. Report what you checked and what you could not.

### M. Only a new mood (preset) of an existing template

1. Add `presets.<name>` to that template's manifest, with a `name` in `en` and `ar` and `tokens.colors` (contrast-checked: text and textMuted 4.5:1 against background and surface, accent 3:1, onPrimary on primary 4.5:1).
2. Everything must derive from tokens. If a colour is hard-coded in the template's CSS, replace it with a token or `color-mix()` of tokens; check that the template's default rendering is unchanged.
3. Site: add a showcase style `{ id: '<template>-<preset>', template, preset, … }`, and let the editor's mood field offer it. See [references/site-wiring.md](references/site-wiring.md#moods). The `icon` union (`'sun' | 'moon'`) may need a new member.
4. Verify as in step 8 (visual baselines only for the new style).

## When you're done

Hand over a short report covering:

- what the template or mood looks like
- the files added and changed
- which checks passed, with numbers
- what you checked by eye and on which devices
- remaining TODOs or assets the user must supply (preview photos, tour video), and the commands to make them
