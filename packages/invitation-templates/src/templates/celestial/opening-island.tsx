'use client';

import { lazyOpening } from '../../shared/opening/lazy-opening';

/** The opening, in a script of its own: only guests of this template download it. */
export const Opening = lazyOpening('celestial', () =>
  import('./opening').then((module) => module.Opening),
);
