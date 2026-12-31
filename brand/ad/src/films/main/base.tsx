// The film's clock, colours and small tools. 60 fps; the music is 128 BPM, so one beat is 28.125 frames.
import React from 'react';
import {
  AbsoluteFill,
  cancelRender,
  continueRender,
  delayRender,
  Img,
  staticFile,
  useCurrentFrame,
} from 'remotion';

export const beat = (n: number) => Math.round(n * 28.125);
/** When each scene starts. */
export const T = {
  open: 0, // "Want your invitation to be special?"
  second: beat(3.75), // "…unforgettable?"
  third: beat(6.75), // "…next level?"
  dont: beat(9.25), // "Then don't send an invitation": a row of cards, all the same
  turn: beat(13), // "Tell a story": one turns over
  press: beat(20) - 34, // a finger on the seal; it breaks on the downbeat
  lift: beat(20), // the invitation opens
  plays: beat(25), // "and plays like a film"
  rotate: beat(28.5), // the phone turns sideways and becomes the frame
  portrait: beat(42), // the photo leaves the page
  split: beat(46), // it becomes the two photos it was made from
  join: beat(51),
  designs: beat(58), // the photo holds still, the world changes round it
  wall: beat(64),
  night: beat(69),
  editor: beat(74),
  look: beat(80),
  publish: beat(85),
  card: beat(90), // one invitation, made out to one guest
  send: beat(106),
  sara: beat(110),
  reply: beat(114),
  guests: beat(118),
  price: beat(122),
  lockup: beat(129),
} as const;
export const END = 4050;
/** Words wait here whenever the picture is on the right: the eye always finds them in the same place. */
export const WORDS = { x: 154, y: 485, size: 84 };
/** The middle of the picture beside them. */
export const STAGE = { x: 1330, y: 540 };

export const C = {
  pearl: '#fbf8fa',
  mist: '#f3edf1',
  ink: '#2b1424',
  muted: '#6d5967',
  bordeaux: '#7a1f47',
  champagne: '#c8a670',
  champagneLight: '#e6cfa6',
  night: '#2a1022',
  nightText: '#cdb6c4',
};
export const DISPLAY = 'Marcellus';
export const SANS = '"Inter Variable", Inter, "Helvetica Neue", Arial, sans-serif';

// ------------------------------------------------------------------------------------------ motion
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (p: number, a: number, b: number) => a + (b - a) * p;
/** Geometric mix: a zoom at a constant visual speed. */
export const zoomMix = (p: number, a: number, b: number) => a * Math.pow(b / a, p);
export const lin = (f: number, start: number, dur: number) => clamp((f - start) / dur);
/** From rest to rest, with no corner in speed or acceleration. */
export const io = (f: number, start: number, dur: number) => {
  const t = lin(f, start, dur);
  return t * t * t * (t * (t * 6 - 15) + 10);
};
/** Arrives fast, settles long. */
export const out = (f: number, start: number, dur: number) =>
  1 - Math.pow(1 - lin(f, start, dur), 4);
/** Leaves from rest at growing speed. */
export const away = (f: number, start: number, dur: number) => Math.pow(lin(f, start, dur), 3);
/** The slow breath of anything held on screen. */
export const idle = (f: number, seed = 0) => ({
  x: Math.sin(f / 71 + seed) * 4,
  y: Math.sin(f / 53 + seed * 1.7) * 5,
  r: Math.sin(f / 89 + seed * 2.3) * 0.25,
});
/** Piecewise path through keyframes, each leg from rest to rest. */
export const path = (f: number, keys: readonly (readonly [number, number])[]) => {
  if (f <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [b, vb] = keys[i];
    const [a, va] = keys[i - 1];
    if (f <= b) return mix(io(f, a, b - a), va, vb);
  }
  return keys[keys.length - 1][1];
};

// -------------------------------------------------------------------------------------------- type
let ready = false;
const fontHandle = delayRender('fonts');
Promise.all([
  new FontFace(DISPLAY, `url(${staticFile('font/marcellus.woff2')})`).load(),
  new FontFace('Inter Variable', `url(${staticFile('font/inter.woff2')})`, {
    weight: '100 900',
  }).load(),
])
  .then((faces) => {
    for (const face of faces) (document.fonts as unknown as { add(f: FontFace): void }).add(face);
    ready = true;
    continueRender(fontHandle);
  })
  .catch((e) => cancelRender(e));

/** Children are laid out only once the brand face is there, so every width below is the real one. */
export const FontGate: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [ok, setOk] = React.useState(ready);
  const [h] = React.useState(() => delayRender('font gate'));
  React.useEffect(() => {
    const go = () => (ready ? (setOk(true), continueRender(h)) : void setTimeout(go, 10));
    go();
  }, [h]);
  return ok ? <>{children}</> : null;
};
let ctx: CanvasRenderingContext2D | null = null;
export const widthOf = (text: string, size: number, font = DISPLAY, weight = 400) => {
  ctx ??= document.createElement('canvas').getContext('2d')!;
  ctx.font = `${weight} ${size}px ${font}`;
  return ctx.measureText(text).width;
};

/** How a word comes and goes: out of focus and a little low, and away the same. */
const wordStyle = (come: number, go: number, size: number): React.CSSProperties => {
  const blur = (1 - come) * 0.2 * size + go * 0.16 * size;
  return {
    opacity: Math.min(1, come * 1.25) * (1 - go),
    transform: `translateY(${(1 - come) * 0.42 * size - go * 0.3 * size}px)`,
    filter: blur > 0.15 ? `blur(${blur}px)` : undefined,
  };
};

/** A line that comes into focus word by word. */
export const Line: React.FC<{
  text: string;
  at: number;
  leave?: number;
  size?: number;
  color?: string;
  gap?: number;
  style?: React.CSSProperties;
  dur?: number;
}> = ({ text, at, leave = 1e9, size = 88, color = C.ink, gap = 5, style, dur = 40 }) => {
  const f = useCurrentFrame();
  if (f < at || f > leave + 30) return null;
  const words = text.split(' ');
  return (
    <div
      style={{
        fontFamily: DISPLAY,
        fontSize: size,
        lineHeight: 1.3,
        color,
        whiteSpace: 'pre',
        letterSpacing: '-0.018em',
        ...style,
      }}
    >
      {words.map((w, i) => (
        <span
          key={i}
          style={{
            display: 'inline-block',
            ...wordStyle(out(f, at + i * gap, dur), io(f, leave + i, 20), size),
          }}
        >
          {w}
          {i < words.length - 1 ? '\u00a0' : ''}
        </span>
      ))}
    </div>
  );
};

/** The words beside a picture. */
export const Say: React.FC<{ text: string; at: number; leave?: number; color?: string }> = (p) => (
  <div style={{ position: 'absolute', left: WORDS.x, top: WORDS.y }}>
    <Line {...p} size={WORDS.size} />
  </div>
);

/** What a fast move leaves on film: `v` is its speed in px a frame, along one axis. */
export const Moving: React.FC<{
  id: string;
  v: number;
  axis?: 'x' | 'y';
  style?: React.CSSProperties;
  children: React.ReactNode;
}> = ({ id, v, axis = 'y', style, children }) => {
  const sigma = Math.min(16, Math.abs(v) * 0.17);
  const on = sigma > 0.4;
  return (
    <>
      {on && (
        <svg width={0} height={0} style={{ position: 'absolute' }}>
          <filter id={id} x="-5%" y="-5%" width="110%" height="110%">
            <feGaussianBlur stdDeviation={axis === 'x' ? `${sigma} 0` : `0 ${sigma}`} />
          </filter>
        </svg>
      )}
      <AbsoluteFill style={{ ...style, filter: on ? `url(#${id})` : undefined }}>
        {children}
      </AbsoluteFill>
    </>
  );
};

/** A screen standing in the room: it arrives turned away and never quite stops turning. */
export const Stand: React.FC<{
  at: number;
  x?: number;
  y?: number;
  children: React.ReactNode;
}> = ({ at, x = STAGE.x, y = STAGE.y, children }) => {
  const f = useCurrentFrame();
  const p = out(f, at, 80);
  const l = idle(f, at / 50);
  return (
    <div
      style={{
        position: 'absolute',
        // Placed by a transform: left and top snap to whole pixels, and a slow float would tick.
        left: 0,
        top: 0,
        transform: `translate(${x + l.x}px, ${y + l.y}px) perspective(2200px) rotateY(${mix(p, -34, -9) + (f - at) * 0.022}deg) rotateX(${mix(p, 10, 3)}deg)`,
      }}
    >
      {children}
    </div>
  );
};

/** One place in a sentence and the words that take turns in it; the line re-centres round them. */
export const Turns: React.FC<{
  items: readonly { text: string; at: number }[];
  size: number;
  color?: string;
}> = ({ items, size, color }) => {
  const f = useCurrentFrame();
  const wide = (t: string) => widthOf(t, size) - 0.018 * size * t.length;
  const w = items
    .slice(1)
    .reduce((v, { text, at }) => mix(io(f, at + 2, 36), v, wide(text)), wide(items[0].text));
  return (
    <span
      style={{
        display: 'inline-block',
        position: 'relative',
        width: w,
        height: '1.3em',
        verticalAlign: 'top',
        color,
      }}
    >
      {items.map(({ text, at }, i) => {
        const come = i ? out(f, at + 14, 40) : 1;
        const go = i < items.length - 1 ? io(f, items[i + 1].at - 2, 20) : 0;
        if (come === 0 || go === 1) return null;
        return (
          <span
            key={text}
            style={{
              position: 'absolute',
              left: 0,
              whiteSpace: 'pre',
              ...wordStyle(come, go, size),
            }}
          >
            {text}
          </span>
        );
      })}
    </span>
  );
};

// ----------------------------------------------------------------------------------------- pictures
/** One moment of a capture. Between two captured frames it shows both, so a slowed capture never steps. */
export const Frame: React.FC<{
  dir: string;
  i: number;
  max: number;
  style?: React.CSSProperties;
}> = ({ dir, i, max, style }) => {
  const at = clamp(i, 0, max);
  const n = Math.floor(at);
  const part = at - n;
  const shot = (k: number, opacity: number) => (
    <Img
      src={staticFile(`cap/${dir}/${String(k).padStart(4, '0')}.jpg`)}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        objectFit: 'cover',
        ...style,
        opacity: opacity * Number(style?.opacity ?? 1),
      }}
    />
  );
  return (
    <>
      {shot(part > 0.97 ? n + 1 : n, 1)}
      {part > 0.03 && part <= 0.97 && shot(n + 1, part)}
    </>
  );
};
export const Pic: React.FC<{ src: string; style?: React.CSSProperties }> = ({ src, style }) => (
  <Img src={staticFile(`cap/${src}`)} style={{ position: 'absolute', ...style }} />
);

export const SCREEN = 390 / 844;
const ICONS = [
  'M0 8h3v4H0zM5 5.5h3V12H5zM10 3h3v9h-3zM15 0h3v12h-3z',
  'M8 2.2c2.3 0 4.4.9 6 2.4l1.2-1.3A10.4 10.4 0 0 0 8 .4 10.4 10.4 0 0 0 .8 3.3L2 4.6a8.6 8.6 0 0 1 6-2.4Zm0 3.6c1.3 0 2.5.5 3.4 1.3l1.2-1.3A6.7 6.7 0 0 0 8 4c-1.8 0-3.4.7-4.6 1.8l1.2 1.3c.9-.8 2.1-1.3 3.4-1.3Zm0 3.5c-.5 0-1 .2-1.3.5L8 11.6l1.3-1.8c-.3-.3-.8-.5-1.3-.5Z',
];
/** The homepage's phone. `h` is the height of its screen; children fill the screen. */
export const Phone: React.FC<{
  h: number;
  children: React.ReactNode;
  status?: boolean;
  shadow?: number;
}> = ({ h, children, status = true, shadow = 1 }) => {
  const w = h * SCREEN;
  const u = w / 390;
  const bezel = 11 * u;
  return (
    <div style={{ position: 'absolute', left: -w / 2, top: -h / 2, width: w, height: h }}>
      <div
        style={{
          position: 'absolute',
          inset: -bezel,
          borderRadius: 64 * u,
          background: '#17101a',
          boxShadow: `inset 0 0 0 ${1.6 * u}px #4b3d4c, 0 ${30 * u}px ${70 * u}px rgb(43 20 36 / ${0.22 * shadow}), 0 ${8 * u}px ${18 * u}px rgb(43 20 36 / ${0.14 * shadow})`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          borderRadius: 53 * u,
          overflow: 'hidden',
          background: C.pearl,
        }}
      >
        {children}
        {status && (
          <div style={{ position: 'absolute', inset: 0, color: C.ink, fontFamily: SANS }}>
            <span
              style={{
                position: 'absolute',
                left: 50 * u,
                top: 17 * u,
                fontSize: 17 * u,
                fontWeight: 600,
              }}
            >
              9:41
            </span>
            <span
              style={{
                position: 'absolute',
                left: '50%',
                top: 11 * u,
                width: 122 * u,
                height: 35 * u,
                marginLeft: -61 * u,
                borderRadius: 20 * u,
                background: '#0b080c',
              }}
            />
            <svg
              viewBox="0 0 66 12"
              style={{ position: 'absolute', right: 32 * u, top: 22 * u, width: 72 * u }}
              fill="currentColor"
            >
              <path d={ICONS[0]} />
              <path d={ICONS[1]} transform="translate(22)" />
              <rect
                x="42.5"
                y="0.5"
                width="21"
                height="11"
                rx="3.2"
                fill="none"
                stroke="currentColor"
                opacity="0.5"
              />
              <rect x="44" y="2" width="16" height="8" rx="1.8" />
            </svg>
          </div>
        )}
      </div>
    </div>
  );
};

/** A fingertip: lands, presses, lifts. */
export const Touch: React.FC<{
  x: number;
  y: number;
  at: number;
  size?: number;
  from?: [number, number];
}> = ({ x, y, at, size = 74, from = [60, 90] }) => {
  const f = useCurrentFrame();
  if (f < at - 18 || f > at + 34) return null;
  const come = out(f, at - 18, 18);
  const down = Math.sin(Math.PI * lin(f, at - 5, 14));
  const go = io(f, at + 7, 16);
  const ring = out(f, at, 34);
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: 0, height: 0 }}>
      <div
        style={{
          position: 'absolute',
          width: size * (1 + ring * 1.4),
          height: size * (1 + ring * 1.4),
          transform: 'translate(-50%,-50%)',
          borderRadius: '50%',
          border: `2px solid ${C.bordeaux}`,
          opacity: f < at ? 0 : 0.5 * (1 - ring),
        }}
      />
      <div
        style={{
          position: 'absolute',
          width: size,
          height: size,
          borderRadius: '50%',
          background: 'rgb(255 255 255 / 0.62)',
          boxShadow: '0 6px 22px rgb(43 20 36 / 0.32), inset 0 0 0 2px rgb(255 255 255 / 0.95)',
          opacity: Math.min(come, 1 - go),
          transform: `translate(calc(-50% + ${(1 - come) * from[0]}px), calc(-50% + ${(1 - come) * from[1]}px)) scale(${1 - 0.22 * down})`,
        }}
      />
    </div>
  );
};
