import styles from './voyage.styles';

/**
 * Things kept from a journey as small inline SVGs: a compass, paper planes and their trails, a
 * postmark, a luggage tag and a skyline of domes and towers. Drawn in `accent` ink; the postmark
 * in `primary`; all decorative.
 */

const VIEW_BOX = {
  compass: '0 0 200 200',
  flight: '0 0 200 200',
  hop: '0 0 240 40',
  trail: '0 0 140 96',
  cloud: '0 0 150 80',
  route: '0 0 100 300',
  tag: '0 0 40 40',
  postmark: '0 0 150 100',
} as const;

type Key = keyof typeof VIEW_BOX;
const symbolId = (key: Key) => `everlune-voyage-${key}`;

const STREET = 'everlune-voyage-street';

/**
 * Every ornament drawn once, as SVG symbols, rendered a single time by the Frame; each use is a
 * light `<use>` reference, which keeps the page small however often the scenes repeat them.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <symbol id={symbolId('compass')} viewBox={VIEW_BOX.compass}>
        <circle className={styles.line} cx={100} cy={100} r={92} strokeWidth={1.4} />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={89}
          strokeWidth={4}
          strokeDasharray="0.5 7.27"
        />
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={87}
          strokeWidth={8}
          strokeDasharray="1.2 67.13"
        />
        <circle className={styles.line} cx={100} cy={100} r={74} strokeWidth={0.6} />
        <path
          className={styles.fill}
          d="M100.0 3.0L106.83 24.31L100.0 20.0L93.17 24.31ZM197.0 100.0L175.69 106.83L180.0 100.0L175.69 93.17ZM100.0 197.0L93.17 175.69L100.0 180.0L106.83 175.69ZM3.0 100.0L24.31 93.17L20.0 100.0L24.31 106.83Z"
        />
      </symbol>
      <symbol id={symbolId('flight')} viewBox={VIEW_BOX.flight}>
        <circle
          className={styles.line}
          cx={100}
          cy={100}
          r={90}
          strokeWidth={1.6}
          strokeDasharray="5 4.42"
        />
        <circle className={styles.line} cx={100} cy={100} r={82} strokeWidth={0.6} />
        <path className={styles.sky} d="M40 24H78V52H40Z" />
        <path
          className={styles.fill}
          transform="translate(44 7) rotate(-6 20 16) scale(0.92)"
          d="M0 11L40 0L27 32L18 21L31 7L13 18Z"
        />
        <circle className={styles.fill} cx={164} cy={163.6} r={4} />
        <circle className={styles.line} cx={164} cy={163.6} r={7.5} strokeWidth={1.2} />
      </symbol>
      <symbol id={symbolId('hop')} viewBox={VIEW_BOX.hop}>
        <path
          className={styles.line}
          strokeWidth={1.4}
          strokeDasharray="6 5"
          d="M10 26C40 34 70 34 98 24M146 20C172 12 204 12 230 22"
        />
        <circle className={styles.fill} cx={7} cy={25} r={3} />
        <circle className={styles.fill} cx={233} cy={23} r={3} />
        <path
          className={styles.fill}
          transform="translate(103 4)"
          d="M0 11L40 0L27 32L18 21L31 7L13 18Z"
        />
      </symbol>
      <symbol id={symbolId('trail')} viewBox={VIEW_BOX.trail}>
        <path
          className={styles.line}
          strokeWidth={1.2}
          strokeDasharray="5 5"
          d="M4 84C30 88 46 72 38 60C30 48 16 60 28 70C44 84 74 70 90 48"
        />
        <path
          className={styles.fill}
          transform="translate(88 12) scale(1.15)"
          d="M0 11L40 0L27 32L18 21L31 7L13 18Z"
        />
      </symbol>
      <symbol id={symbolId('cloud')} viewBox={VIEW_BOX.cloud}>
        <path
          className={styles.cloud}
          d="M8 62H132A16 16 0 0 0 128 31A24 24 0 0 0 84 22A18 18 0 0 0 52 34A15 15 0 0 0 26 42A10.5 10.5 0 0 0 8 62Z"
        />
        <path
          className={styles.line}
          strokeWidth={1}
          strokeLinecap="round"
          d="M8 62H132A16 16 0 0 0 128 31A24 24 0 0 0 84 22M52 34A15 15 0 0 0 26 42M24 70H96M108 70H124"
        />
      </symbol>
      <symbol id={symbolId('route')} viewBox={VIEW_BOX.route}>
        <path
          className={styles.line}
          strokeWidth={1.4}
          strokeDasharray="5 5"
          d="M50 0C90 40 88 70 50 96S12 150 46 184S90 240 54 300"
        />
        <path
          className={styles.fill}
          d="M50 96C45.5 88.5 42.5 84.0 42.5 79.5A7.5 7.5 0 0 1 57.5 79.5C57.5 84.0 54.5 88.5 50 96ZM50 82.5A3.0 3.0 0 0 0 50 76.5A3.0 3.0 0 0 0 50 82.5ZM46 184C41.5 176.5 38.5 172.0 38.5 167.5A7.5 7.5 0 0 1 53.5 167.5C53.5 172.0 50.5 176.5 46 184ZM46 170.5A3.0 3.0 0 0 0 46 164.5A3.0 3.0 0 0 0 46 170.5ZM74 232C69.5 224.5 66.5 220.0 66.5 215.5A7.5 7.5 0 0 1 81.5 215.5C81.5 220.0 78.5 224.5 74 232ZM74 218.5A3.0 3.0 0 0 0 74 212.5A3.0 3.0 0 0 0 74 218.5Z"
        />
        <path
          className={styles.line}
          strokeWidth={0.8}
          d="M42 97A8 3 0 0 0 58 97M38 185A8 3 0 0 0 54 185M66 233A8 3 0 0 0 82 233"
        />
      </symbol>
      <symbol id={symbolId('tag')} viewBox={VIEW_BOX.tag}>
        <path className={styles.paper} d="M12 12L20 4L28 12V38H12Z" />
        <path
          className={styles.line}
          strokeWidth={1}
          strokeLinejoin="round"
          d="M12 12L20 4L28 12V38H12ZM20 9.5C20 4 24 2 29 1M15 33H25M15 30H25"
        />
        <circle className={styles.line} cx={20} cy={11.5} r={2} strokeWidth={1} />
        <path
          className={styles.fill}
          d="M20 26C15 22 14.5 20 15.5 18.4C17 16.6 19.2 17.2 20 19C20.8 17.2 23 16.6 24.5 18.4C25.5 20 25 22 20 26Z"
        />
      </symbol>
      <symbol id={symbolId('postmark')} viewBox={VIEW_BOX.postmark}>
        <g className={styles.ink} strokeWidth={2.2}>
          <circle cx={45} cy={50} r={38} />
          <circle cx={45} cy={50} r={33} strokeWidth={1} />
          <circle cx={45} cy={50} r={29} strokeWidth={4} strokeDasharray="2.4 4.61" />
          <circle cx={45} cy={50} r={22} strokeWidth={1} />
          <path d="M70 32q8-7 16 0t16 0t16 0t16 0t16 0M70 44q8-7 16 0t16 0t16 0t16 0t16 0M70 56q8-7 16 0t16 0t16 0t16 0t16 0M70 68q8-7 16 0t16 0t16 0t16 0t16 0" />
        </g>
        <path
          className={styles.inkFill}
          transform="translate(30 38) scale(0.75)"
          d="M0 11L40 0L27 32L18 21L31 7L13 18Z"
        />
      </symbol>
      <defs>
        <path
          id={STREET}
          d="M0 140V70H14V58H18V50H22V58H34V74H46V62A12 13 0 0 1 58 49V44H59V49A12 13 0 0 1 71 62V74H78V40L80 30L82 40V74H94V54H112V66H122V36H126V28H134V36H138V72H150V60H160V46L168 8L176 46V72H186V64A10 11 0 0 1 206 64V72H214V48H232V58H244V76H252V38L254 28L256 38V64A16 17 0 0 1 271 47V41H273V47A16 17 0 0 1 288 64V38L290 28L292 38V76H302V56H318V44H330V70H340V26Q356 34 356 72H366V60H384V68H400V140Z"
        />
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

/** A ship’s compass around a clear centre. */
export const Compass = ornament('compass');
/** A paper plane circling the globe, on its way to a marked spot. */
export const Flight = ornament('flight');
/** A short hop by paper plane, under every scene heading. */
export const Divider = ornament('hop');
/** A paper plane trailing its looping route. */
export const PaperPlane = ornament('trail');
/** A drawn cloud. */
export const Cloud = ornament('cloud');
/** A dashed route with its stops, running down the margin of the story. */
export const Route = ornament('route');
/** A luggage tag: the marker of a moment without a photo. */
export const LuggageTag = ornament('tag');
/** A postmark with its cancelling waves, struck across the hero stamp. */
export const Postmark = ornament('postmark');

/** A skyline of domes, minarets and towers along the foot of the stage. */
export function Skyline({ className }: { className?: string | undefined }) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 100"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      focusable="false"
    >
      {/* The same street three times over: it runs past both sides of wide screens. */}
      {[-400, 0, 400].map((x) => (
        <use key={x} href={`#${STREET}`} x={x} />
      ))}
    </svg>
  );
}
