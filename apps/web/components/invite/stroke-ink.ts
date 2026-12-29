import { type Ink, inkPaths } from '@/lib/invite/ink';

/** Draws a signature in the context's stroke colour, no line thinner than `thinnest`. */
export const strokeInk = (ctx: CanvasRenderingContext2D, ink: Ink, thinnest = 0): void => {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const path of inkPaths(ink)) {
    ctx.lineWidth = Math.max(path.width, thinnest);
    ctx.stroke(new Path2D(path.d));
  }
};
