// The films in this project. Each registers as its own composition (and is reachable by the Sheet).
import type React from 'react';
import { Film, duration } from './films/main/Film';
import { Poster } from './films/main/Poster';

export const FILMS: Record<
  string,
  { component: React.FC; duration: number; fps: number; width?: number; height?: number }
> = {
  main: { component: Film, duration, fps: 60 },
  poster: { component: Poster, duration: 1, fps: 60 },
};
