/** One `bytes=start-end` range (or a suffix `bytes=-n`) within `size`, or undefined. */
export const byteRange = (
  header: string | null,
  size: number,
): { start: number; end: number } | 'unsatisfiable' | undefined => {
  const match = header ? /^bytes=(\d*)-(\d*)$/.exec(header.trim()) : null;
  if (!match) return undefined;
  const [, from = '', to = ''] = match;
  if (!from && !to) return undefined;
  let start: number;
  let end: number;
  if (from) {
    start = Number(from);
    end = to ? Math.min(Number(to), size - 1) : size - 1;
  } else {
    start = Math.max(0, size - Number(to));
    end = size - 1;
  }
  if (start > end || start >= size) return 'unsatisfiable';
  return { start, end };
};
