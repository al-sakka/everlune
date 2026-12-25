import styles from './celestial.styles';

/**
 * Instruments of the night sky as small inline SVGs: an astrolabe ring, orbits, constellations
 * and the phases of the moon. Gold (`accent`) throughout; all decorative.
 */

const VIEW_BOX = {
  astrolabe: '0 0 200 200',
  orbits: '0 0 200 200',
  phases: '0 0 240 40',
  lyra: '0 0 160 90',
  moon: '0 0 160 90',
  trail: '0 0 100 300',
  star: '0 0 40 40',
} as const;

type Key = keyof typeof VIEW_BOX;
const symbolId = (key: Key) => `everlune-celestial-${key}`;

/** A four-pointed star, radius 10, centred on the origin. */
const STAR = 'M0-10Q1.2-1.2 10 0Q1.2 1.2 0 10Q-1.2 1.2-10 0Q-1.2-1.2 0-10Z';

function Star({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <path className={styles.fill} d={STAR} transform={`translate(${x} ${y}) scale(${r / 10})`} />
  );
}

/**
 * Every ornament drawn once, as SVG symbols, rendered a single time by the Frame; each use is a
 * light `<use>` reference, which keeps the page small however often the scenes repeat them.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <symbol id={symbolId('astrolabe')} viewBox={VIEW_BOX.astrolabe}>
        <circle className={styles.line} cx={100} cy={100} r={97} strokeWidth={0.8} />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={91}
          strokeWidth={6}
          strokeDasharray="0.6 7.34"
        />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={90}
          strokeWidth={10}
          strokeDasharray="1 46.12"
        />
        <circle className={styles.line} cx={100} cy={100} r={84} strokeWidth={0.6} />
        <circle className={styles.fill} cx={100} cy={16} r={4} />
        <circle className={styles.soft} cx={172.7} cy={142} r={5.5} />
        <circle className={styles.fill} cx={41} cy={159} r={2.6} />
        <Star x={27.3} y={58} r={7} />
      </symbol>
      <symbol id={symbolId('orbits')} viewBox={VIEW_BOX.orbits}>
        <g className={styles.line} strokeWidth={0.8}>
          <circle cx={100} cy={100} r={76} strokeDasharray="1.5 4" />
          <ellipse cx={100} cy={100} rx={97} ry={82} transform="rotate(-24 100 100)" />
          <ellipse cx={100} cy={100} rx={97} ry={82} transform="rotate(36 100 100)" />
        </g>
        <circle className={styles.fill} cx={188.6} cy={60.5} r={4} />
        <circle className={styles.soft} cx={21.5} cy={43} r={6} />
        <Star x={52} y={180} r={7} />
        <Star x={150} y={180} r={4} />
      </symbol>
      <symbol id={symbolId('phases')} viewBox={VIEW_BOX.phases}>
        <path className={styles.line} strokeWidth={0.8} d="M4 20H48M192 20H236" />
        <path
          className={styles.fill}
          d="M66 13a7 7 0 0 1 0 14a3.15 7 0 0 0 0-14M90 11a9 9 0 0 1 0 18a0.18 9 0 0 0 0-18M150 11a9 9 0 0 0 0 18a0.18 9 0 0 1 0-18M174 13a7 7 0 0 0 0 14a3.15 7 0 0 1 0-14"
        />
        <circle className={styles.fill} cx={120} cy={20} r={11} />
        <Star x={50} y={20} r={4} />
        <Star x={190} y={20} r={4} />
      </symbol>
      <symbol id={symbolId('lyra')} viewBox={VIEW_BOX.lyra}>
        <path
          className={styles.line}
          strokeWidth={0.7}
          strokeDasharray="3 2"
          d="M10 24L44 12L72 30L104 22L148 46L120 72L84 62L72 30"
        />
        <Star x={10} y={24} r={6} />
        <Star x={44} y={12} r={4} />
        <Star x={72} y={30} r={8} />
        <Star x={104} y={22} r={4} />
        <Star x={148} y={46} r={6} />
        <Star x={120} y={72} r={4} />
        <Star x={84} y={62} r={5} />
      </symbol>
      <symbol id={symbolId('moon')} viewBox={VIEW_BOX.moon}>
        <path className={styles.soft} d="M52 12a34 34 0 1 0 30 52a30 30 0 0 1-30-52Z" />
        <path
          className={styles.line}
          strokeWidth={0.7}
          strokeDasharray="3 2"
          d="M96 30L122 14L150 34L138 66"
        />
        <Star x={96} y={30} r={5} />
        <Star x={122} y={14} r={3} />
        <Star x={150} y={34} r={7} />
        <Star x={138} y={66} r={4} />
      </symbol>
      <symbol id={symbolId('trail')} viewBox={VIEW_BOX.trail}>
        <path
          className={styles.line}
          strokeWidth={0.7}
          strokeDasharray="3 2"
          d="M30 6L68 46L40 92L62 138L34 178L70 222L48 262L66 296"
        />
        <Star x={30} y={6} r={5} />
        <Star x={68} y={46} r={8} />
        <Star x={40} y={92} r={4} />
        <Star x={62} y={138} r={6} />
        <Star x={34} y={178} r={9} />
        <Star x={70} y={222} r={4} />
        <Star x={48} y={262} r={6} />
        <Star x={66} y={296} r={4} />
      </symbol>
      <symbol id={symbolId('star')} viewBox={VIEW_BOX.star}>
        <Star x={20} y={20} r={18} />
        <g transform="rotate(45 20 20)">
          <Star x={20} y={20} r={9} />
        </g>
        <circle className={styles.line} cx={20} cy={20} r={13} strokeWidth={0.5} />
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

/** The graduated ring of an astrolabe, with planets riding on it. */
export const Astrolabe = ornament('astrolabe');
/** Two crossed orbits around a clear centre. */
export const Orbits = ornament('orbits');
/** The phases of the moon, under every scene heading. */
export const Divider = ornament('phases');
/** A constellation, joined by fine dashes. */
export const Constellation = ornament('lyra');
/** A crescent moon with companion stars. */
export const Crescent = ornament('moon');
/** A long constellation running down the margin of the story. */
export const StarTrail = ornament('trail');
/** A bright star: the marker of a moment without a photo. */
export const Polaris = ornament('star');
