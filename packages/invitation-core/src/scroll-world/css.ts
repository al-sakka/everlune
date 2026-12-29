/**
 * The Scroll-World engine stylesheet: generic, template-independent rules that turn the custom
 * properties emitted by `compile.ts` into scroll-driven animations.
 *
 * Two modes, chosen entirely in CSS (no JavaScript, no flash, no hydration step):
 *
 *   cinematic  a sticky, viewport-sized stage; every scene is an absolutely positioned shot
 *              whose camera, layers and hand-overs are animated against the world's
 *              view-timeline. Requires scroll-driven animation support, motion allowed by
 *              both the visitor (`prefers-reduced-motion`) and the invitation
 *              (`data-sw-motion="full"`), and a viewport at least 30rem tall — which also
 *              catches landscape phones and 200% zoom, where a fixed stage cannot fit text.
 *   static     the default: scenes are ordinary full-height sections in document flow,
 *              showing each composition at rest. Complete, accessible and printable.
 *
 * Variable contract (set inline by the renderer from `compile.ts`):
 *   world   --sw-screens
 *   scene   --sw-s --sw-e (window, % of progress), --sw-pre --sw-post (screens)
 *   shot    --sw-t-a --sw-t-b (hand-over window), --sw-t-zoom --sw-t-zoom-in --sw-t-travel
 *           --sw-t-ox --sw-t-oy; type in data-sw-t
 *   plane   --sw-c{x,y,z,r}{0,1} --sw-ce, portrait --sw-pc{x,y,z,r}{0,1} --sw-pce
 *   layer   --sw-l{x,y,w,h,a,r}, portrait --sw-p{x,y,w,h,a,r} and height cap --sw-pk
 *           (compile.ts PORTRAIT_REFERENCE_ASPECT), static aspect --sw-sa
 *   enter   --sw-in-{a,b,ease} + --sw-in-{o,x,y,s} or --sw-in-{clip,shown};
 *           portrait override --sw-pin-* (same keys)
 *   exit    --sw-out-* as enter; portrait override --sw-pout-*
 *   drift   --sw-dr-{a,b,ease}, --sw-dr-l{x,y,z,r}, --sw-dr-p{x,y,z,r}
 */

/** Stage width ÷ height below which the portrait composition applies. */
export const PORTRAIT_BELOW = 0.8;

/** Condition under which the cinematic mode runs (for template stylesheets that need it). */
export const CINEMATIC_SUPPORTS =
  'supports (animation-timeline: view()) and (container-type: size)';
export const CINEMATIC_MEDIA =
  'screen and (prefers-reduced-motion: no-preference) and (min-height: 30rem)';

const W = ".sw-world[data-sw-motion='full']";
const PORTRAIT = `(aspect-ratio < ${PORTRAIT_BELOW})`;
const LANDSCAPE = `(aspect-ratio >= ${PORTRAIT_BELOW})`;
const DIR_X = 'var(--sw-dir)';

const CAMERA_KEYS = ['x0', 'y0', 'z0', 'r0', 'x1', 'y1', 'z1', 'r1'] as const;

/** `--sw-x0:var(--sw-cx0);…`: picks one composition's camera values for the keyframes. */
const cameraVars = (source: 'c' | 'pc') =>
  CAMERA_KEYS.map((key) => `--sw-${key}:var(--sw-${source}${key})`).join(';');

const MOTION_KEYS = {
  a: 'a',
  b: 'b',
  e: 'ease',
  o: 'o',
  x: 'x',
  y: 'y',
  s: 's',
  c: 'clip',
  h: 'shown',
};

/**
 * `--sw-ia:var(--sw-in-a);…`: the enter (`i`) or exit (`u`) parameters for the keyframes, read
 * from the landscape variables or, in portrait, from the portrait ones when the layer has them.
 */
const pick = (short: 'i' | 'u', source: string, override?: string) =>
  Object.entries(MOTION_KEYS)
    .map(([key, name]) =>
      override
        ? `--sw-${short}${key}:var(--sw-${override}-${name},var(--sw-${source}-${name}))`
        : `--sw-${short}${key}:var(--sw-${source}-${name})`,
    )
    .join(';');

/**
 * Box and drift values a layer leaves out of its inline style when they are at their default
 * (compile.ts boxVars). Set on the layer itself, never inherited, so a value always belongs to
 * its own layer; an inline value overrides it.
 */
export const LAYER_DEFAULTS =
  '--sw-lh:auto;--sw-ph:auto;--sw-la:auto;--sw-pa:auto;--sw-lr:0;--sw-pr:0;--sw-dr-ease:linear;' +
  ['lx', 'ly', 'lz', 'lr', 'px', 'py', 'pz', 'pr'].map((key) => `--sw-dr-${key}:0`).join(';');

const STATIC = `
.sw-world{position:relative;--sw-dir:1}
[dir='rtl'] .sw-world,.sw-world[dir='rtl']{--sw-dir:-1}
.sw-stage{position:relative}
.sw-scene{position:relative;display:block;overflow:clip;isolation:isolate}
.sw-set{position:relative;box-sizing:border-box;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(1.25rem,3svh,2.5rem);min-block-size:100svh;padding:clamp(3.5rem,10svh,6rem) clamp(1.25rem,6vw,4rem);isolation:isolate}
.sw-foot{position:absolute;z-index:1;inset-inline:0;inset-block-end:0}
.sw-shot,.sw-plane{display:contents}
.sw-plane>:not(.sw-layer){display:flex;flex-direction:column;align-items:center;gap:inherit;inline-size:100%;margin:0;padding:0;list-style:none}
.sw-layer{${LAYER_DEFAULTS};position:relative;box-sizing:border-box;inline-size:min(100%,calc(var(--sw-lw) * 0.64rem));aspect-ratio:var(--sw-sa)}
.sw-layer[data-sw-decor]{position:absolute;z-index:-1;inline-size:calc(var(--sw-lw) * 1%);inset-inline-start:calc((var(--sw-lx) - var(--sw-lw) / 2) * 1%);top:calc(var(--sw-ly) * 1%);translate:0 -50%;pointer-events:none}
.sw-layer[data-sw-only='cinematic']{display:none}
.sw-in,.sw-out,.sw-drift{display:block;inline-size:100%;block-size:100%}
.sw-photo{position:relative;display:block;inline-size:100%;block-size:100%;margin:0;overflow:hidden}
.sw-photo>img{display:block;inline-size:100%;block-size:100%;object-fit:cover}
.sw-photo[data-sw-fit='contain']{display:grid;place-items:center;overflow:visible}
.sw-photo[data-sw-fit='contain']>img{inline-size:auto;block-size:auto;max-inline-size:100%;max-block-size:100%;object-fit:contain}
.sw-photo>[data-sw-fallback]{display:grid;place-items:center;inline-size:100%;block-size:100%}
`;

/*
 * Phones: the browser's toolbars collapse and return as the guest scrolls, so the viewport
 * height changes mid-scroll. Everything that shapes the timeline is sized to the small
 * viewport (svh), which never changes: the world's length, the sticky stage (the container
 * that layers and cq units resolve against) and the scene flow. Nothing re-lays out when the
 * toolbars move, and a screen of scroll always equals the stage height. Only the scene's set
 * (its background) extends down to the large viewport (lvh), so the area uncovered when the
 * toolbars hide is painted; its planes stay inside the always-visible small viewport.
 * On desktops svh = lvh and both insets are zero.
 *
 * Paced scrolling (WorldSnap.tsx) glides between rest points; a screen of scroll is exactly
 * 100svh, the stage height, so `n` screens down the world is where that moment plays.
 * The host's footer (`.sw-foot`) fades in with the last scene's content: a scene of about 1.7
 * screens, whose content arrives between 1.6 and 1.15 screens before the end.
 *
 * While scrolling (`data-sw-scrolling`), time-based ambient motion on decorative layers is
 * paused: on its own it is cheap, but alongside the scroll-driven animations it forces a
 * style pass on every frame.
 *
 * Scenes far from the guest are asleep (`data-sw-asleep`, WorldSleep.tsx): the browser skips
 * their contents, animations included.
 *
 * Weak devices (`data-sw-lite` on <html>) get a lighter rendering of the same scenes:
 * InvitationView.module.css in invitation-react, linked once instead of inlined in every page.
 */
const CINEMATIC = `
${W}{block-size:calc(var(--sw-screens) * 100svh);overflow:clip;view-timeline:--sw-world block}
${W} .sw-stage{position:sticky;top:0;block-size:100svh;container:sw-stage/size;overflow:visible}
${W}[data-sw-scrolling] [data-sw-decor]{animation-play-state:paused}
${W} .sw-set{position:absolute;inset:0 0 calc(100svh - 100lvh);display:block;min-block-size:0;padding:0;gap:0;isolation:auto}
${W} .sw-scene{position:absolute;inset:0;overflow:visible;isolation:auto;pointer-events:none;--sw-pe:none;animation:sw-pre linear backwards,sw-post linear forwards,sw-live linear none;animation-timeline:--sw-world,--sw-world,--sw-world;animation-range:contain 0% contain var(--sw-s),contain var(--sw-e) contain 100%,contain var(--sw-s) contain var(--sw-e)}
${W} .sw-scene[data-sw-asleep]{content-visibility:auto}
${W} .sw-foot{pointer-events:none;animation:sw-foot linear both;animation-timeline:--sw-world;animation-range:contain calc(100% - 160svh) contain calc(100% - 115svh)}
${W} .sw-shot{position:absolute;inset:0;display:block;transform-origin:calc(50% + (var(--sw-t-ox,50) - 50) * ${DIR_X} * 1%) calc(var(--sw-t-oy,50) * 1%)}
${W} .sw-shot[data-sw-t]{animation:sw-dissolve-in linear both;animation-timeline:--sw-world;animation-range:contain var(--sw-t-a) contain var(--sw-t-b)}
${W} .sw-shot[data-sw-t='dissolve-in']{animation-name:sw-dissolve-in}
${W} .sw-shot[data-sw-t='dissolve-out']{animation-name:sw-dissolve-out}
${W} .sw-shot[data-sw-t='zoom-in']{animation-name:sw-zoom-in;animation-timing-function:cubic-bezier(0.22,0.61,0.36,1)}
${W} .sw-shot[data-sw-t='zoom-out']{animation-name:sw-zoom-out;animation-timing-function:cubic-bezier(0.55,0,1,0.45)}
${W} .sw-shot[data-sw-t='pan-in']{animation-name:sw-pan-in;animation-timing-function:cubic-bezier(0.65,0,0.35,1)}
${W} .sw-shot[data-sw-t='pan-out']{animation-name:sw-pan-out;animation-timing-function:cubic-bezier(0.65,0,0.35,1)}
${W} .sw-shot[data-sw-t='rise-in']{animation-name:sw-rise-in;animation-timing-function:cubic-bezier(0.65,0,0.35,1)}
${W} .sw-shot[data-sw-t='rise-out']{animation-name:sw-rise-out;animation-timing-function:cubic-bezier(0.65,0,0.35,1)}
${W} .sw-shot[data-sw-t='veil-in']{animation-name:sw-veil-in}
${W} .sw-shot[data-sw-t='veil-out']{animation-name:sw-veil-out}
${W} .sw-plane{position:absolute;inset:0 0 calc(100lvh - 100svh);display:block;transform-origin:50% 50%;${cameraVars('c')};--sw-ease:var(--sw-ce);animation:sw-cam linear both;animation-timeline:--sw-world;animation-range:contain var(--sw-s) contain var(--sw-e);animation-timing-function:var(--sw-ease)}
${W} .sw-plane[data-sw-still]{animation:none}
${W} .sw-plane{pointer-events:none}
${W} .sw-plane>:not(.sw-layer){display:block;inline-size:0;block-size:0;margin:0;padding:0}
${W} .sw-layer:not([data-sw-decor]){pointer-events:var(--sw-pe)}
${W} .sw-layer{position:absolute;box-sizing:border-box;margin:0;--sw-x:var(--sw-lx);--sw-y:var(--sw-ly);--sw-w:var(--sw-lw);--sw-h:var(--sw-lh);--sw-a:var(--sw-la);--sw-r:var(--sw-lr);inset-inline-start:calc(var(--sw-x) * 1%);top:calc(var(--sw-y) * 1%);inline-size:calc(var(--sw-w) * 1%);block-size:var(--sw-h);aspect-ratio:var(--sw-a);translate:calc(-50% * ${DIR_X}) -50%;rotate:calc(var(--sw-r) * ${DIR_X} * 1deg)}
${W} .sw-layer[data-sw-decor]{z-index:auto;pointer-events:none}
${W} .sw-layer[data-sw-only='cinematic']{display:block}
${W} .sw-layer[data-sw-only='static']{display:none}
${W} :is(.sw-in,.sw-out,.sw-drift){display:block;inline-size:100%;block-size:100%}
${W} .sw-in{${pick('i', 'in')}}
${W} .sw-out{${pick('u', 'out')}}
${W} .sw-in[data-sw-kind='move']{animation:sw-in linear both}
${W} .sw-in[data-sw-kind='clip']{animation:sw-in-clip linear both}
${W} .sw-out[data-sw-kind='move']{animation:sw-out linear both}
${W} .sw-out[data-sw-kind='clip']{animation:sw-out-clip linear both}
${W} .sw-in[data-sw-kind]{animation-timeline:--sw-world;animation-range:contain var(--sw-ia) contain var(--sw-ib);animation-timing-function:var(--sw-ie)}
${W} .sw-out[data-sw-kind]{animation-timeline:--sw-world;animation-range:contain var(--sw-ua) contain var(--sw-ub);animation-timing-function:var(--sw-ue)}
${W} .sw-drift{--sw-dx:var(--sw-dr-lx);--sw-dy:var(--sw-dr-ly);--sw-dz:var(--sw-dr-lz);--sw-dt:var(--sw-dr-lr);animation:sw-drift linear both;animation-timeline:--sw-world;animation-range:contain var(--sw-dr-a) contain var(--sw-dr-b);animation-timing-function:var(--sw-dr-ease)}
@container sw-stage ${PORTRAIT}{
${W} .sw-plane{${cameraVars('pc')};--sw-ease:var(--sw-pce)}
${W} .sw-layer{--sw-x:var(--sw-px);--sw-y:var(--sw-py);--sw-w:var(--sw-pw);--sw-h:var(--sw-ph);--sw-a:var(--sw-pa);--sw-r:var(--sw-pr);inline-size:calc(var(--sw-w)*min(1%,var(--sw-pk,1e3)*1cqh))}
${W} .sw-layer[data-sw-hide='portrait']{display:none}
${W} .sw-in{${pick('i', 'in', 'pin')}}
${W} .sw-out{${pick('u', 'out', 'pout')}}
${W} .sw-drift{--sw-dx:var(--sw-dr-px);--sw-dy:var(--sw-dr-py);--sw-dz:var(--sw-dr-pz);--sw-dt:var(--sw-dr-pr)}
}
@container sw-stage ${LANDSCAPE}{
${W} .sw-layer[data-sw-hide='landscape']{display:none}
}
`;

const KEYFRAMES = `
@keyframes sw-pre{from{translate:0 calc(var(--sw-pre) * 100svh)}to{translate:0 0}}
@keyframes sw-post{from{translate:0 0}to{translate:0 calc(var(--sw-post) * -100svh)}}
@keyframes sw-live{from,to{pointer-events:auto;--sw-pe:auto}}
@keyframes sw-foot{from{opacity:0;pointer-events:none}to{opacity:1;pointer-events:auto}}
@keyframes sw-cam{from{transform:scale(var(--sw-z0)) rotate(calc(var(--sw-r0) * ${DIR_X} * 1deg)) translate(calc(var(--sw-x0) * ${DIR_X} * -1cqw),calc(var(--sw-y0) * -1cqh))}to{transform:scale(var(--sw-z1)) rotate(calc(var(--sw-r1) * ${DIR_X} * 1deg)) translate(calc(var(--sw-x1) * ${DIR_X} * -1cqw),calc(var(--sw-y1) * -1cqh))}}
@keyframes sw-in{from{opacity:var(--sw-io);translate:calc(var(--sw-ix) * ${DIR_X} * 1cqw) calc(var(--sw-iy) * 1cqh);scale:var(--sw-is)}}
@keyframes sw-in-clip{from{clip-path:var(--sw-ic)}to{clip-path:var(--sw-ih)}}
@keyframes sw-out{to{opacity:var(--sw-uo);translate:calc(var(--sw-ux) * ${DIR_X} * 1cqw) calc(var(--sw-uy) * 1cqh);scale:var(--sw-us)}}
@keyframes sw-out-clip{from{clip-path:var(--sw-uh)}to{clip-path:var(--sw-uc)}}
@keyframes sw-drift{from{translate:calc(var(--sw-dx) * ${DIR_X} * -1cqw) calc(var(--sw-dy) * -1cqh);scale:calc(1 - var(--sw-dz));rotate:calc(var(--sw-dt) * ${DIR_X} * -1deg)}to{translate:calc(var(--sw-dx) * ${DIR_X} * 1cqw) calc(var(--sw-dy) * 1cqh);scale:calc(1 + var(--sw-dz));rotate:calc(var(--sw-dt) * ${DIR_X} * 1deg)}}
@keyframes sw-dissolve-in{0%{opacity:0}65%,100%{opacity:1}}
@keyframes sw-dissolve-out{0%,35%{opacity:1}100%{opacity:0}}
@keyframes sw-zoom-out{0%{scale:1;opacity:1}55%{opacity:1}100%{scale:var(--sw-t-zoom);opacity:0}}
@keyframes sw-zoom-in{0%{scale:var(--sw-t-zoom-in);opacity:0}45%{opacity:1}100%{scale:1;opacity:1}}
@keyframes sw-pan-out{to{translate:calc(var(--sw-t-travel) * ${DIR_X} * -1cqw) 0}}
@keyframes sw-pan-in{from{translate:calc(var(--sw-t-travel) * ${DIR_X} * 1cqw) 0}}
@keyframes sw-rise-out{0%{translate:0 0;opacity:1}60%{opacity:1}100%{translate:0 calc(var(--sw-t-travel) * -0.45cqh);opacity:0}}
@keyframes sw-rise-in{from{translate:0 calc(var(--sw-t-travel) * 1cqh)}}
@keyframes sw-veil-in{0%,49.9%{opacity:0}50%,100%{opacity:1}}
@keyframes sw-veil-out{0%,50%{opacity:1}50.1%,100%{opacity:0}}
`;

const minify = (css: string) =>
  css
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('');

/** The engine stylesheet. Emit once per page (React deduplicates it by id). */
export const SCROLL_WORLD_CSS = minify(`
${STATIC}
@${CINEMATIC_SUPPORTS}{@media ${CINEMATIC_MEDIA}{${CINEMATIC}}}
${KEYFRAMES}
`);
