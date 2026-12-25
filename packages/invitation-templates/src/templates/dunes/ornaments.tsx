import styles from './dunes.styles';

/**
 * The desert as small inline SVGs: a rayed sun, Sadu weaving, date palms, a tent, footprints and
 * a caravan on a crest of sand. Sun and weaving use `accent`; palms are the text colour warmed by
 * it; all decorative.
 */

const VIEW_BOX = {
  sun: '0 0 200 200',
  sadu: '0 0 240 40',
  frond: '0 0 150 110',
  palm: '0 0 100 160',
  prints: '0 0 100 300',
  tent: '0 0 40 40',
} as const;

type Key = keyof typeof VIEW_BOX;
const symbolId = (key: Key) => `everlune-dunes-${key}`;

const CARAVAN = 'everlune-dunes-caravan';
const RIDGE = 'everlune-dunes-ridge';
const CROWN = 'everlune-dunes-crown';
const FROND = 'everlune-dunes-one-frond';
const RAYS = 'everlune-dunes-rays';
const CAMEL = 'everlune-dunes-camel';

/**
 * Every ornament drawn once, as SVG symbols, rendered a single time by the Frame; each use is a
 * light `<use>` reference, which keeps the page small however often the scenes repeat them.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <symbol id={symbolId('sun')} viewBox={VIEW_BOX.sun}>
        <path
          id={RAYS}
          className={styles.fill}
          d="M97.6 20l2.4-17 2.4 17ZM108.1 20.4l3.6-8.6 1.2 9.3ZM118.4 22.1l6.7-15.8-2.1 17.1ZM128.4 25.2l5.7-7.4-1.2 9.3ZM137.9 29.5l10.6-13.6-6.4 16ZM146.8 35.1l7.4-5.7-3.6 8.6ZM154.8 41.8l13.7-10.3-10.3 13.7ZM162 49.4l8.6-3.6-5.7 7.4ZM168.1 57.9l16-6.4-13.6 10.6ZM173 67.2l9.3-1.2-7.4 5.7ZM176.6 77l17.1-2.1-15.8 6.7ZM179 87.2l9.3 1.2-8.6 3.6Z"
        />
        <use href={`#${RAYS}`} transform="rotate(90 100 100)" />
        <use href={`#${RAYS}`} transform="rotate(180 100 100)" />
        <use href={`#${RAYS}`} transform="rotate(270 100 100)" />
        <circle className={styles.line} cx={100} cy={100} r={76} strokeWidth={1.6} />
        <circle className={styles.line} cx={100} cy={100} r={72} strokeWidth={0.6} />
      </symbol>
      <symbol id={symbolId('sadu')} viewBox={VIEW_BOX.sadu}>
        <path className={styles.line} strokeWidth={1} d="M20 12H220M20 28H220" />
        <path
          className={styles.fill}
          d="M26.0 20L32 14.0L38.0 20L32 26.0ZM42.0 20L48 14.0L54.0 20L48 26.0ZM58.0 20L64 14.0L70.0 20L64 26.0ZM74.0 20L80 14.0L86.0 20L80 26.0ZM90.0 20L96 14.0L102.0 20L96 26.0ZM138.0 20L144 14.0L150.0 20L144 26.0ZM154.0 20L160 14.0L166.0 20L160 26.0ZM170.0 20L176 14.0L182.0 20L176 26.0ZM186.0 20L192 14.0L198.0 20L192 26.0ZM202.0 20L208 14.0L214.0 20L208 26.0ZM106.0 20L120 6.0L134.0 20L120 34.0ZM2.0 20L6 16.0L10.0 20L6 24.0ZM230.0 20L234 16.0L238.0 20L234 24.0Z"
        />
        <path
          className={styles.ink}
          d="M20 12L24 16L28 12ZM20 28L24 24L28 28ZM36 12L40 16L44 12ZM36 28L40 24L44 28ZM52 12L56 16L60 12ZM52 28L56 24L60 28ZM68 12L72 16L76 12ZM68 28L72 24L76 28ZM84 12L88 16L92 12ZM84 28L88 24L92 28ZM148 12L152 16L156 12ZM148 28L152 24L156 28ZM164 12L168 16L172 12ZM164 28L168 24L172 28ZM180 12L184 16L188 12ZM180 28L184 24L188 28ZM196 12L200 16L204 12ZM196 28L200 24L204 28ZM212 12L216 16L220 12ZM212 28L216 24L220 28ZM113.0 20L120 13.0L127.0 20L120 27.0Z"
        />
      </symbol>
      <symbol id={symbolId('frond')} viewBox={VIEW_BOX.frond}>
        <g id={FROND} transform="translate(-6 -4)">
          <path
            className={styles.leaf}
            d="M8 1q9 4 13 14zM8 1q10-2 16-11zM16 2q10 5 14 17zM16 2q11-1 19-12zM24 3q11 6 15 19zM24 3q13-1 21-13zM32 5q12 6 16 21zM32 5q14-1 23-13zM40 7q13 7 16 23zM40 7q15-1 25-13zM49 9q13 8 16 24zM49 9q15 0 26-13zM57 11q13 8 16 25zM57 11q15 0 27-12zM66 14q13 9 15 26zM66 14q15 1 27-12zM74 17q12 9 14 25zM74 17q15 1 27-11zM83 20q12 9 13 25zM83 20q15 1 26-10zM92 24q11 8 12 24zM92 24q14 1 25-9zM101 27q10 8 11 22zM101 27q13 2 23-8zM110 31q9 7 9 20zM110 31q11 2 21-7zM120 36q8 7 8 18zM120 36q10 2 19-5zM129 40q6 6 6 15zM129 40q8 2 16-4zM138 45q5 5 5 12zM138 45q7 1 13-3zM148 50q4 4 3 9zM148 50q5 1 10-2z"
          />
          <path className={styles.leafLine} strokeWidth={1.2} d="M0 0Q66 6 148 50" />
        </g>
        <use
          href={`#${FROND}`}
          transform="translate(-6 -4) rotate(39) scale(0.82) translate(6 4)"
        />
      </symbol>
      <symbol id={symbolId('palm')} viewBox={VIEW_BOX.palm}>
        <path className={styles.trunk} d="M46 160C49 124 46 88 48 52H53C53 88 56 124 60 160Z" />
        <g id={CROWN}>
          <use
            href={`#${FROND}`}
            transform="translate(50 52) rotate(-2.39) scale(0.31 0.5) rotate(-18.67) translate(6 4)"
          />
          <use
            href={`#${FROND}`}
            transform="translate(50 52) rotate(35.84) scale(0.28 0.46) rotate(-18.67) translate(6 4)"
          />
          <use
            href={`#${FROND}`}
            transform="translate(50 52) rotate(-56.98) scale(0.31 0.42) rotate(-18.67) translate(6 4)"
          />
        </g>
        <use href={`#${CROWN}`} transform="matrix(-1 0 0 1 100 0)" />
        <path
          className={styles.fill}
          d="M44 56a4 4 0 1 0 .1 0ZM56 57a4 4 0 1 0 .1 0ZM50 60a4 4 0 1 0 .1 0Z"
        />
      </symbol>
      <symbol id={symbolId('prints')} viewBox={VIEW_BOX.prints}>
        <g className={styles.print}>
          <path
            transform="translate(39.0 12) rotate(-20)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(71.46 40) rotate(-16)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(56.02 68) rotate(-6)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(78.25 96) rotate(6)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(50.06 124) rotate(16)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(61.75 152) rotate(20)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(29.16 180) rotate(17)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(44.23 208) rotate(7)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(21.55 236) rotate(-5)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(49.36 264) rotate(-15)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
          <path
            transform="translate(37.5 292) rotate(-20)"
            d="M-4 9C-6 4-5-6 0-8C5-6 6 4 4 9C2 12-2 12-4 9ZM0-8L0 10"
          />
        </g>
      </symbol>
      <symbol id={symbolId('tent')} viewBox={VIEW_BOX.tent}>
        <path className={styles.soft} d="M4 34L20 11L36 34Z" />
        <path
          className={styles.fill}
          d="M15 34L20 11L25 34ZM19.4 6H20.6V12H19.4ZM20.6 6L26 7.6L20.6 9.4Z"
        />
        <path
          className={styles.line}
          strokeWidth={0.9}
          strokeLinejoin="round"
          d="M4 34L20 11L36 34ZM0 34.5H40M20 11L1 27M20 11L39 27"
        />
      </symbol>
      <defs>
        <g id={CARAVAN}>
          {/* One camel, 34 × 24, walking towards the end edge; the others follow in its steps. */}
          <path
            id={CAMEL}
            d="M4 10C5 8 8 8 10 7C12 2 16 2 18 7C20 8 21 9 22 9C24 9 24 5 25 3C25.5 1.5 27 1 28 1.5L31 2.6L30.6 4L28 4.2C27.5 7 27 11 23 13L22.4 14L22 24H20.6L20.2 15H19L18.6 24H17.2L16.8 15C13 16 11 15.6 9 15L8.6 24H7.2L6.8 15.4L5.8 15L5 24H3.6L4 14C3 13 3 11 4 10Z"
            transform="translate(118 39) scale(0.72)"
          />
          <use href={`#${CAMEL}`} x={28} y={-5.5} />
          <use href={`#${CAMEL}`} x={56} y={-9.5} />
          <use href={`#${CAMEL}`} x={88} y={-12} />
          <path
            className={styles.rope}
            d="M140 42Q144 45 149 39M168 36Q172 39 177 35M196 32Q202 36 209 32"
          />
        </g>
        <g id={RIDGE}>
          <path d="M-1 70C60 61.6 100 60 140 52C180 44 214 42 236 46C274 53 300 84 401 70V140H-1Z" />
          <path
            className={styles.shade}
            d="M236 46C274 53 300 84 400 70V140H190C250 118 262 78 236 46Z"
          />
        </g>
      </defs>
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

/** A rayed sun around a clear centre. */
export const Sun = ornament('sun');
/** A band of Sadu weaving, under every scene heading. */
export const Divider = ornament('sadu');
/** Palm fronds leaning in from a corner. */
export const Frond = ornament('frond');
/** A date palm. */
export const Palm = ornament('palm');
/** Footprints in the sand, running down the margin of the story. */
export const Footprints = ornament('prints');
/** A desert tent: the marker of a moment without a photo. */
export const Tent = ornament('tent');

/** A crest of sand on the bottom edge of the stage, with a caravan crossing it. */
export function Dunes({ className }: { className?: string | undefined }) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 100"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      <use className={styles.caravan} href={`#${CARAVAN}`} />
      {/* The same ridge repeated: it runs past both sides of wide screens. */}
      {[-400, 0, 400, 800].map((x) => (
        <use key={x} href={`#${RIDGE}`} x={x} />
      ))}
    </svg>
  );
}
