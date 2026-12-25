import styles from './pearl.styles';

/**
 * Treasures of the shallows as small inline SVGs: a scallop shell, strands of pearls, branching
 * coral and a stream of bubbles. Coral and shell use `accent`; nacre is mixed from the surface;
 * all decorative.
 */

const VIEW_BOX = {
  strand: '0 0 200 200',
  wave: '0 0 240 40',
  coral: '0 0 120 120',
  drape: '0 0 160 90',
  stream: '0 0 100 300',
  shell: '0 0 100 82',
} as const;

type Key = keyof typeof VIEW_BOX;
const symbolId = (key: Key) => `everlune-pearl-${key}`;

/**
 * Every ornament drawn once, as SVG symbols, rendered a single time by the Frame; each use is a
 * light `<use>` reference, which keeps the page small however often the scenes repeat them.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <symbol id={symbolId('strand')} viewBox={VIEW_BOX.strand}>
        <circle
          className={styles.nacre}
          cx={100}
          cy={100}
          r={89}
          strokeWidth={11}
          strokeDasharray="0 15.53"
        />
        <circle
          className={styles.shine}
          cx={98.68}
          cy={98.24}
          r={89}
          strokeWidth={3.52}
          strokeDasharray="0 15.53"
        />
        <circle className={styles.line} cx={100} cy={100} r={79} strokeWidth={0.6} />
      </symbol>
      <symbol id={symbolId('wave')} viewBox={VIEW_BOX.wave}>
        <path
          className={styles.line}
          strokeWidth={1.2}
          d="M6 20q11-9 22 0t22 0t22 0t22 0M146 20q11-9 22 0t22 0t22 0t22 0"
        />
        <circle className={styles.pearl} cx={120} cy={20} r={11} />
        <circle className={styles.glint} cx={116} cy={16} r={3.4} />
        <circle className={styles.pearl} cx={101} cy={20} r={4} />
        <circle className={styles.pearl} cx={139} cy={20} r={4} />
      </symbol>
      <symbol id={symbolId('coral')} viewBox={VIEW_BOX.coral}>
        <path
          className={styles.coral}
          d="M60 120C58 96 62 84 56 66C50 50 40 42 38 22M56 66C66 52 68 40 64 14M59 88C74 76 84 66 86 44M86 58C94 50 98 42 98 30M59 96C44 88 32 82 24 62M24 70C16 64 12 56 12 46M40 38C32 32 28 26 26 16M66 34C74 28 78 22 78 14"
        />
        <g className={styles.pearl}>
          <circle cx={38} cy={22} r={3.4} />
          <circle cx={64} cy={14} r={3.4} />
          <circle cx={86} cy={44} r={3} />
          <circle cx={98} cy={30} r={3.4} />
          <circle cx={12} cy={46} r={3.2} />
          <circle cx={26} cy={16} r={2.6} />
          <circle cx={78} cy={14} r={2.6} />
        </g>
      </symbol>
      <symbol id={symbolId('drape')} viewBox={VIEW_BOX.drape}>
        <path
          className={styles.nacre}
          strokeWidth={5}
          strokeDasharray="0 6.4"
          d="M0 6C30 60 90 74 160 0M0 34C24 74 60 84 96 62"
        />
        <path
          className={styles.shine}
          strokeWidth={1.6}
          strokeDasharray="0 6.4"
          d="M-0.6 5.2C29.4 59.2 89.4 73.2 159.4 -0.8M-0.6 33.2C23.4 73.2 59.4 83.2 95.4 61.2"
        />
      </symbol>
      <symbol id={symbolId('stream')} viewBox={VIEW_BOX.stream}>
        <g className={styles.bubble}>
          <circle cx={50.0} cy={14} r={2.4} />
          <circle cx={67.23} cy={34} r={4.0} />
          <circle cx={71.42} cy={54} r={5.6} />
          <circle cx={59.4} cy={74} r={7.2} />
          <circle cx={40.26} cy={94} r={2.4} />
          <circle cx={28.49} cy={114} r={4.0} />
          <circle cx={33.0} cy={134} r={5.6} />
          <circle cx={50.37} cy={154} r={7.2} />
          <circle cx={67.46} cy={174} r={2.4} />
          <circle cx={71.34} cy={194} r={4.0} />
          <circle cx={59.07} cy={214} r={5.6} />
          <circle cx={39.93} cy={234} r={7.2} />
          <circle cx={28.42} cy={254} r={2.4} />
          <circle cx={33.24} cy={274} r={4.0} />
          <circle cx={50.74} cy={294} r={5.6} />
        </g>
      </symbol>
      <symbol id={symbolId('shell')} viewBox={VIEW_BOX.shell}>
        <path
          className={styles.shell}
          d="M50 71L5.5 53.02A6.44 6.44 0 0 1 11.72 42.04A6.44 6.44 0 0 1 20.6 33.06A6.44 6.44 0 0 1 31.5 26.71A6.44 6.44 0 0 1 43.69 23.42A6.44 6.44 0 0 1 56.31 23.42A6.44 6.44 0 0 1 68.5 26.71A6.44 6.44 0 0 1 79.4 33.06A6.44 6.44 0 0 1 88.28 42.04A6.44 6.44 0 0 1 94.5 53.02ZM38 67H62L59 77H41Z"
        />
        <path
          className={styles.ribs}
          d="M50 71L5.5 53.02A6.44 6.44 0 0 1 11.72 42.04ZM50 71L20.6 33.06A6.44 6.44 0 0 1 31.5 26.71ZM50 71L43.69 23.42A6.44 6.44 0 0 1 56.31 23.42ZM50 71L68.5 26.71A6.44 6.44 0 0 1 79.4 33.06ZM50 71L88.28 42.04A6.44 6.44 0 0 1 94.5 53.02Z"
        />
        <path
          className={styles.growth}
          strokeWidth={0.7}
          d="M16.62 57.51A4.83 4.83 0 0 1 21.29 49.28A4.83 4.83 0 0 1 27.95 42.55A4.83 4.83 0 0 1 36.13 37.78A4.83 4.83 0 0 1 45.27 35.31A4.83 4.83 0 0 1 54.73 35.31A4.83 4.83 0 0 1 63.87 37.78A4.83 4.83 0 0 1 72.05 42.55A4.83 4.83 0 0 1 78.71 49.28A4.83 4.83 0 0 1 83.38 57.51M26.82 61.63A3.35 3.35 0 0 1 30.06 55.92A3.35 3.35 0 0 1 34.68 51.24A3.35 3.35 0 0 1 40.37 47.93A3.35 3.35 0 0 1 46.71 46.22A3.35 3.35 0 0 1 53.29 46.22A3.35 3.35 0 0 1 59.63 47.93A3.35 3.35 0 0 1 65.32 51.24A3.35 3.35 0 0 1 69.94 55.92A3.35 3.35 0 0 1 73.18 61.63"
        />
        <path
          className={styles.line}
          strokeWidth={0.9}
          strokeLinejoin="round"
          d="M50 71L5.5 53.02A6.44 6.44 0 0 1 11.72 42.04A6.44 6.44 0 0 1 20.6 33.06A6.44 6.44 0 0 1 31.5 26.71A6.44 6.44 0 0 1 43.69 23.42A6.44 6.44 0 0 1 56.31 23.42A6.44 6.44 0 0 1 68.5 26.71A6.44 6.44 0 0 1 79.4 33.06A6.44 6.44 0 0 1 88.28 42.04A6.44 6.44 0 0 1 94.5 53.02ZM50 71L11.72 42.04M50 71L20.6 33.06M50 71L31.5 26.71M50 71L43.69 23.42M50 71L56.31 23.42M50 71L68.5 26.71M50 71L79.4 33.06M50 71L88.28 42.04M38 67L41 77H59L62 67"
        />
      </symbol>
    </svg>
  );
}

const ornament = (key: Key) =>
  function Ornament({ className }: { className?: string | undefined }) {
    return (
      <svg className={className} viewBox={VIEW_BOX[key]} aria-hidden="true" focusable="false">
        <use href={`#${symbolId(key)}`} />
      </svg>
    );
  };

/** A string of pearls around a clear centre. */
export const Strand = ornament('strand');
/** A ripple either side of a pearl, under every scene heading. */
export const Divider = ornament('wave');
/** A branch of coral. */
export const Coral = ornament('coral');
/** Strands of pearls draped from a corner. */
export const Drape = ornament('drape');
/** A stream of bubbles, rising up the margin of the story. */
export const Stream = ornament('stream');
/** A scallop shell: the marker of a moment without a photo. */
export const Scallop = ornament('shell');

/** A swell of water along the foot of the stage. Stretched to its layer, whatever the screen. */
export function Tide({ className }: { className?: string | undefined }) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M-2 34Q50 4 100 28T200 26T300 30T402 20V102H-2Z" />
    </svg>
  );
}
