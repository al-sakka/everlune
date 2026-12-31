// The still that stands for the film before it plays: the name and the promise, and the real invitation at night
// in three of its designs. `npx remotion still src/index.ts poster everlune-ad-poster.jpg` (scripts/finish.sh does it).
import React from 'react';
import { AbsoluteFill } from 'remotion';
import { C, DISPLAY, FontGate, Phone, Pic } from './base';
import { Burst } from './Petals';

const MOON = { x: 1370, y: 520, r: 490 };

const Screen: React.FC<{ src: string; x: number; y: number; h: number; turn: number }> = ({
  src,
  x,
  y,
  h,
  turn,
}) => (
  <div
    style={{
      position: 'absolute',
      left: x,
      top: y,
      transform: `rotateY(${turn}deg) rotateZ(${turn * 0.16}deg)`,
    }}
  >
    <Phone h={h} status={false} shadow={3}>
      <Pic src={src} style={{ inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
    </Phone>
  </div>
);

export const Poster: React.FC = () => (
  <AbsoluteFill style={{ background: C.night, overflow: 'hidden' }}>
    <FontGate>
      <AbsoluteFill
        style={{
          background: `radial-gradient(circle at ${MOON.x}px ${MOON.y}px, #7a2f52 0, #54203c 460px, ${C.night} 1050px)`,
        }}
      />
      <div
        style={{
          position: 'absolute',
          left: MOON.x - MOON.r,
          top: MOON.y - MOON.r,
          width: MOON.r * 2,
          height: MOON.r * 2,
          borderRadius: '50%',
          background: `radial-gradient(circle at 36% 30%, #fff 0, #f9ecd6 45%, ${C.champagneLight} 100%)`,
          boxShadow: '0 0 160px 30px rgb(247 226 190 / 0.35)',
        }}
      />
      {/* Behind the phones and the words: never over a face or a letter. */}
      <Burst at={-34} x={MOON.x} y={620} n={130} power={46} life={150} seed="poster" up={0.2} />
      <AbsoluteFill style={{ perspective: 2400, perspectiveOrigin: `${MOON.x}px 50%` }}>
        <Screen src="wall-celestial-dark/0110.jpg" x={1062} y={590} h={720} turn={24} />
        <Screen src="wall-andalus-dark/0110.jpg" x={1678} y={590} h={720} turn={-24} />
        <Screen src="open/0259.jpg" x={MOON.x} y={560} h={880} turn={0} />
      </AbsoluteFill>
      <div
        style={{ position: 'absolute', left: 130, top: 318, color: '#fff', fontFamily: DISPLAY }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 20, fontSize: 64 }}>
          <svg viewBox="7.03 3.5 13.5 17" width={54} height={68}>
            <defs>
              <mask id="poster-moon">
                <circle cx="15.537" cy="12" r="8.5" fill="#fff" />
                <circle cx="22.728" cy="9.665" r="9.5" fill="#000" />
              </mask>
            </defs>
            <circle cx="15.537" cy="12" r="8.5" fill={C.champagneLight} mask="url(#poster-moon)" />
          </svg>
          Everlune
        </div>
        <div style={{ marginTop: 56, fontSize: 108, lineHeight: 1.1, letterSpacing: '-0.018em' }}>
          Your story is
          <br />
          the invitation
        </div>
      </div>
    </FontGate>
  </AbsoluteFill>
);
