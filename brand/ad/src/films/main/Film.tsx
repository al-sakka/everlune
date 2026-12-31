// Everlune: the ad. One invitation, followed from its seal to the last guest. See BEATS.md.
import React from 'react';
import { AbsoluteFill, useCurrentFrame } from 'remotion';
import { C, END, FontGate, T } from './base';
import { Opening } from './Opening';
import { Portrait } from './Portrait';
import { Designs } from './Designs';
import { Editor } from './Editor';
import { Personal } from './Personal';
import { Guests } from './Guests';
import { Ending } from './Ending';
import { Sound } from './Sound';

export const JOINS = [
  { at: T.turn, len: 48 },
  { at: T.rotate, len: 60 },
  { at: T.portrait, len: 60 },
  { at: T.split, len: 70 },
  { at: T.join, len: 70 },
  { at: T.wall, len: 90 },
  { at: T.night, len: 70 },
  { at: T.editor - 20, len: 60 },
  { at: T.look - 14, len: 40 },
  { at: T.publish - 14, len: 40 },
  { at: T.card - 26, len: 90 },
  { at: T.send - 4, len: 60 },
  { at: T.sara - 14, len: 40 },
  { at: T.guests - 14, len: 60 },
  { at: T.price - 6, len: 60 },
  { at: T.lockup, len: 90 },
];
export const LOCKUP = T.lockup + 170;
export const duration = END;

const PARTS: [React.FC, number, number][] = [
  [Opening, 0, T.portrait],
  [Portrait, T.portrait, T.designs + 60],
  [Designs, T.designs, T.editor + 50],
  [Editor, T.editor - 30, T.card],
  [Personal, T.card, T.send],
  [Guests, T.send, T.price + 50],
  [Ending, T.price, 1e9],
];

export const Film: React.FC = () => {
  const f = useCurrentFrame();
  return (
    <AbsoluteFill style={{ background: C.pearl }}>
      <FontGate>
        {/* The night leaves by uncovering the editor, so the editor lies beneath it. */}
        {[0, 1, 3, 2, 4, 5, 6].map((i) => {
          const [Part, a, b] = PARTS[i];
          return f >= a && f < b ? <Part key={i} /> : null;
        })}
      </FontGate>
      <Sound />
    </AbsoluteFill>
  );
};
