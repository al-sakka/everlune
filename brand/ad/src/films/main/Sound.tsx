import React from 'react';
import { Audio, Sequence, staticFile } from 'remotion';
import { sfx } from '../../sfx';
import { beat, T } from './base';
import { KEYS_A, KEYS_B, PRESS } from './Editor';
import { TAPS } from './Guests';
import { CARD } from './Personal';

/** Made by scripts/air.py. `leadMs` is how far into the file its loudest moment is, so that lands on the frame. */
const AIR = {
  move: { src: 'sfx/air-move.wav', leadMs: 420 },
  burst: { src: 'sfx/air-burst.wav', leadMs: 60 },
  gather: { src: 'sfx/air-gather.wav', leadMs: 1950 },
  hit: { src: 'sfx/air-hit.wav', leadMs: 20 },
} as const;
const SOUNDS = { ...sfx, ...AIR };

type Cue = [keyof typeof SOUNDS, number, number];
const CUES: Cue[] = [
  // The air: every big move of the camera, at the middle of the move.
  ['move', 36, 0.2], // out of the first word
  ['move', T.dont + 20, 0.16], // the cards rise
  ['move', T.turn + 31, 0.2], // one turns over
  ['move', beat(16.5) + 50, 0.18], // into the seal
  ['hit', T.lift, 0.2],
  ['burst', T.lift, 0.3],
  ['move', T.rotate + 38, 0.1], // the phone becomes the frame
  ['move', T.portrait + 30, 0.1],
  ...[0, 2, 4].map((n): Cue => ['move', T.designs + beat(n) + 28, 0.1]),
  ['move', T.wall + 20, 0.18],
  ['move', T.night + 30, 0.2], // the eclipse
  ['hit', T.night + 34, 0.12],
  ['move', T.editor + 8, 0.18],
  ['move', KEYS_B - 18, 0.13], // her card turns over
  ['move', T.look, 0.12],
  ['move', T.publish, 0.15],
  ['move', T.card + 30, 0.13],
  ['hit', CARD.seal + 8, 0.17], // the wax seal
  ['move', T.send + 28, 0.13],
  ['burst', TAPS.send + 10, 0.24], // a yes
  ['move', T.guests + 6, 0.14],
  ['move', T.price + 37, 0.14],
  ['gather', T.lockup + 72, 0.13], // the petals become the moon
  ['hit', T.lockup + 78, 0.08],
  ['mixkit-2384', T.turn + 14, 0.2],
  ['mixkit-3124', T.press, 0.24],
  ['kenney-rpg-cloth4', T.lift + 6, 0.3],
  ['kenney-rpg-cloth1', T.split + 16, 0.22],
  ['kenney-rpg-cloth1', T.join + 16, 0.2],
  ...[0, 2, 4, 7, 9, 11].map((i): Cue => ['mixkit-1125', Math.round(KEYS_A + i * 4.4), 0.1]),
  ...[0, 3, 5, 8, 10].map((i): Cue => ['mixkit-1125', Math.round(KEYS_B + i * 4.4), 0.1]),
  ['mixkit-3124', T.look + 42, 0.2],
  ['mixkit-3124', T.look + 104, 0.2],
  ['mixkit-3124', PRESS, 0.26],
  ['kenney-rpg-cloth1', T.card + 14, 0.2],
  ...[0, 2, 3, 5, 7, 9].map((i): Cue => ['mixkit-1125', Math.round(CARD.type + i * CARD.per), 0.1]),
  ['mixkit-3124', CARD.create, 0.22],
  ['kenney-rpg-cloth4', CARD.seal + 6, 0.36],
  ['mixkit-2384', T.send + 40, 0.14],
  ['mixkit-3124', TAPS.seal, 0.2],
  ['mixkit-3124', TAPS.accept, 0.2],
  ['mixkit-3124', TAPS.send, 0.24],
];

export const Sound: React.FC = () => (
  <>
    {/* The music, already making room for the voice: scripts/score.mjs. */}
    <Audio src={staticFile('sfx/score.wav')} />
    <Audio src={staticFile('voice/voice.wav')} volume={0.8} />
    {CUES.map(([id, at, volume], i) => {
      const lead = Math.round((SOUNDS[id].leadMs / 1000) * 60);
      return (
        <Sequence key={i} from={at - lead} durationInFrames={180}>
          <Audio src={staticFile(SOUNDS[id].src)} volume={volume} />
        </Sequence>
      );
    })}
  </>
);
