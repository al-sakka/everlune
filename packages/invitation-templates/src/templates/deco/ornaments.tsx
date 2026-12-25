import styles from './deco.styles';

/**
 * Art Deco geometry as small inline SVGs: a jazz-age clock face, sunrays, stepped corners, fans
 * and a skyscraper's spine. Drawn in gilt lines (`accent`); all decorative.
 */

const VIEW_BOX = {
  dial: '0 0 200 200',
  rays: '0 0 200 200',
  rule: '0 0 240 40',
  step: '0 0 120 120',
  tower: '0 0 100 300',
  fan: '0 0 40 40',
} as const;

type Key = keyof typeof VIEW_BOX;
const symbolId = (key: Key) => `everlune-deco-${key}`;

/**
 * Every ornament drawn once, as SVG symbols, rendered a single time by the Frame; each use is a
 * light `<use>` reference, which keeps the page small however often the scenes repeat them.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <symbol id={symbolId('dial')} viewBox={VIEW_BOX.dial}>
        <circle className={styles.line} cx={100} cy={100} r={97} strokeWidth={1.6} />
        <circle className={styles.line} cx={100} cy={100} r={93.5} strokeWidth={0.6} />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={86}
          strokeWidth={9}
          strokeDasharray="0.8 8.21"
        />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={84}
          strokeWidth={13}
          strokeDasharray="2.6 41.38"
        />
        <circle className={styles.line} cx={100} cy={100} r={76} strokeWidth={0.6} />
        <path
          className={styles.fill}
          d="M94.0 17L100 6.0L106.0 17L100 28.0ZM94.0 183L100 172.0L106.0 183L100 194.0ZM6.0 100L17 94.0L28.0 100L17 106.0ZM172.0 100L183 94.0L194.0 100L183 106.0Z"
        />
      </symbol>
      <symbol id={symbolId('rays')} viewBox={VIEW_BOX.rays}>
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={95}
          strokeWidth={7}
          strokeDasharray="1.6 23.27"
        />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={86}
          strokeWidth={16}
          strokeDasharray="0.9 10.36"
        />
        <circle className={styles.line} cx={100} cy={100} r={76} strokeWidth={1.6} />
        <circle className={styles.line} cx={100} cy={100} r={73} strokeWidth={0.6} />
      </symbol>
      <symbol id={symbolId('rule')} viewBox={VIEW_BOX.rule}>
        <path
          className={styles.line}
          strokeWidth={1}
          d="M8 20H98M142 20H232M34 15H98M142 15H206M34 25H98M142 25H206"
        />
        <path className={styles.line} strokeWidth={1.2} d="M102.0 20L120 2.0L138.0 20L120 38.0Z" />
        <path
          className={styles.fill}
          d="M111.0 20L120 11.0L129.0 20L120 29.0ZM0.0 20L4 16.0L8.0 20L4 24.0ZM232.0 20L236 16.0L240.0 20L236 24.0Z"
        />
      </symbol>
      <symbol id={symbolId('step')} viewBox={VIEW_BOX.step}>
        <path className={styles.line} strokeWidth={1.6} d="M3 117V40H22V22H40V3H117" />
        <path
          className={styles.line}
          strokeWidth={0.8}
          d="M10 117V47H29V29H47V10H117M17 117V54H36V36H54V17H117"
        />
        <path className={styles.fill} d="M6.0 13L13 6.0L20.0 13L13 20.0Z" />
      </symbol>
      <symbol id={symbolId('tower')} viewBox={VIEW_BOX.tower}>
        <path className={styles.line} strokeWidth={1} d="M50 0V300M42 0V300M58 0V300" />
        <path
          className={styles.line}
          strokeWidth={1.4}
          d="M22 40L50 18L78 40M30 40L50 24L70 40M22 90L50 68L78 90M30 90L50 74L70 90M22 140L50 118L78 140M30 140L50 124L70 140M22 190L50 168L78 190M30 190L50 174L70 190M22 240L50 218L78 240M30 240L50 224L70 240M22 290L50 268L78 290M30 290L50 274L70 290"
        />
        <path
          className={styles.fill}
          d="M44.0 40L50 31.0L56.0 40L50 49.0ZM44.0 90L50 81.0L56.0 90L50 99.0ZM44.0 140L50 131.0L56.0 140L50 149.0ZM44.0 190L50 181.0L56.0 190L50 199.0ZM44.0 240L50 231.0L56.0 240L50 249.0ZM44.0 290L50 281.0L56.0 290L50 299.0Z"
        />
      </symbol>
      <symbol id={symbolId('fan')} viewBox={VIEW_BOX.fan}>
        <path
          className={styles.line}
          strokeWidth={1}
          d="M3 30A17 17 0 0 1 37 30ZM9 30A11 11 0 0 1 31 30M24.7 28.29L35.97 24.19M23.83 26.79L33.02 19.07M22.5 25.67L28.5 15.28M20.87 25.08L22.95 13.26M19.13 25.08L17.05 13.26M17.5 25.67L11.5 15.28M16.17 26.79L6.98 19.07M15.3 28.29L4.03 24.19"
        />
        <path className={styles.fill} d="M15 30A5 5 0 0 1 25 30ZM3 33H37V34H3Z" />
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

/** A jazz-age clock face around a clear centre. */
export const Dial = ornament('dial');
/** Sunrays radiating from a double ring. */
export const Rays = ornament('rays');
/** Stepped rules meeting at a diamond, under every scene heading. */
export const Divider = ornament('rule');
/** A stepped corner bracket. */
export const Step = ornament('step');
/** The spine of a skyscraper, running down the margin of the story. */
export const Tower = ornament('tower');
/** A lacquered fan: the marker of a moment without a photo. */
export const Fan = ornament('fan');
