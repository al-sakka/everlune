import styles from './floral.styles';

/**
 * Hand-drawn botanicals as small inline SVGs (no requests, a few dozen shapes each).
 * Colours come from theme variables through CSS classes: blossoms use `accent`, leaves and
 * stems use `primary`. All ornaments are decorative and hidden from assistive technology.
 */

const SYMBOL_ID = {
  sprig: 'everlune-floral-sprig',
  divider: 'everlune-floral-divider',
  wreath: 'everlune-floral-wreath',
  bud: 'everlune-floral-bud',
  path: 'everlune-floral-path',
  ring: 'everlune-floral-ring',
} as const;

const VIEW_BOX = {
  sprig: '0 0 160 90',
  divider: '0 0 240 40',
  wreath: '0 0 200 200',
  bud: '0 0 40 40',
  path: '0 0 100 300',
  ring: '0 0 200 200',
} as const;

const r2 = (value: number) => Math.round(value * 100) / 100;
/** Positions: a tenth of a unit is a fraction of a pixel, and the page sends every digit twice. */
const r1 = (value: number) => Math.round(value * 10) / 10;

/** One blossom drawn once (radius 10, centred on the origin) and reused by every ornament. */
const BLOSSOM_ID = 'everlune-floral-blossom';

function BlossomDef() {
  return (
    <g id={BLOSSOM_ID}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cy={-5.5} rx={4.2} ry={6} transform={`rotate(${angle})`} />
      ))}
      <circle className={styles.bloomCenter} r={2.6} />
    </g>
  );
}

/** Petals take their fill from the `<use>` (accent or soft accent); the centre has its own. */
function Blossom({
  cx,
  cy,
  r,
  soft = false,
}: {
  cx: number;
  cy: number;
  r: number;
  soft?: boolean;
}) {
  return (
    <use
      href={`#${BLOSSOM_ID}`}
      className={soft ? styles.petalSoft : styles.petal}
      transform={`translate(${cx} ${cy}) scale(${r2(r / 10)})`}
    />
  );
}

function Leaf({ x, y, angle, size }: { x: number; y: number; angle: number; size: number }) {
  return (
    <ellipse
      className={styles.leaf}
      rx={r2(size * 0.38)}
      ry={size}
      transform={`translate(${x} ${y}) rotate(${r1(angle)})`}
    />
  );
}

/** A curved stem with alternating leaves, ending in a blossom. */
function SprigArt() {
  return (
    <symbol id={SYMBOL_ID.sprig} viewBox="0 0 160 90">
      <path className={styles.stem} d="M8 84 C 48 76, 92 52, 132 18" fill="none" />
      <Leaf x={34} y={72} angle={-30} size={11} />
      <Leaf x={46} y={84} angle={70} size={9} />
      <Leaf x={66} y={58} angle={-40} size={12} />
      <Leaf x={80} y={70} angle={60} size={10} />
      <Leaf x={98} y={42} angle={-50} size={11} />
      <Leaf x={112} y={52} angle={45} size={9} />
      <Blossom cx={136} cy={16} r={14} />
      <Blossom cx={118} cy={30} r={7} soft />
    </symbol>
  );
}

/** Symmetric section divider: two leafy branches around a central blossom. */
function DividerArt() {
  const leaves = [
    { x: 92, y: 20, angle: 60, size: 6 },
    { x: 78, y: 14, angle: -60, size: 6 },
    { x: 64, y: 21, angle: 70, size: 5 },
    { x: 50, y: 16, angle: -70, size: 5 },
  ];
  return (
    <symbol id={SYMBOL_ID.divider} viewBox="0 0 240 40">
      <path className={styles.stem} d="M36 20 Q 78 12 106 20 M134 20 Q 162 12 204 20" fill="none" />
      {leaves.map((leaf) => (
        <g key={leaf.x}>
          <Leaf {...leaf} />
          <Leaf x={240 - leaf.x} y={leaf.y} angle={-leaf.angle} size={leaf.size} />
        </g>
      ))}
      <Blossom cx={120} cy={20} r={11} />
      <circle className={styles.petalSoft} cx={30} cy={20} r={2.5} />
      <circle className={styles.petalSoft} cx={210} cy={20} r={2.5} />
    </symbol>
  );
}

const WREATH_LEAVES = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2;
  const radius = index % 2 === 0 ? 80 : 70;
  return {
    x: r1(100 + Math.cos(angle) * radius),
    y: r1(100 + Math.sin(angle) * radius),
    angle: r1((angle * 180) / Math.PI + (index % 2 === 0 ? 30 : -30)),
    size: index % 3 === 0 ? 10 : 8,
  };
});

/** Circular wreath used as the hero centrepiece when there is no photo. */
function WreathArt() {
  return (
    <symbol id={SYMBOL_ID.wreath} viewBox="0 0 200 200">
      <circle className={styles.stem} cx={100} cy={100} r={75} fill="none" />
      {WREATH_LEAVES.map((leaf, index) => (
        <Leaf key={index} {...leaf} />
      ))}
      <Blossom cx={44} cy={150} r={16} />
      <Blossom cx={66} cy={170} r={10} soft />
      <Blossom cx={28} cy={124} r={8} soft />
      <Blossom cx={156} cy={50} r={14} />
      <Blossom cx={170} cy={76} r={8} soft />
    </symbol>
  );
}

/** A single blossom, used as the marker of each milestone. */
function BudArt() {
  return (
    <symbol id={SYMBOL_ID.bud} viewBox="0 0 40 40">
      <Leaf x={12} y={28} angle={-50} size={7} />
      <Leaf x={28} y={28} angle={50} size={7} />
      <Blossom cx={20} cy={20} r={14} />
    </symbol>
  );
}

const PATH_LEAVES = Array.from({ length: 16 }, (_, index) => {
  const y = 12 + index * 18;
  const x = r1(50 + Math.sin(y / 34) * 26);
  const side = index % 2 === 0 ? 1 : -1;
  return { x: r1(x + side * 7), y, angle: side * 55, size: index % 3 === 0 ? 7 : 5.5 };
});

/** A long winding stem with leaves and buds: the garden path the story walks down. */
function GardenPathArt() {
  const d = Array.from({ length: 31 }, (_, index) => {
    const y = index * 10;
    return `${index === 0 ? 'M' : 'L'}${r1(50 + Math.sin(y / 34) * 26)} ${y}`;
  }).join(' ');
  return (
    <symbol id={SYMBOL_ID.path} viewBox="0 0 100 300">
      <path className={styles.stem} d={d} fill="none" />
      {PATH_LEAVES.map((leaf) => (
        <Leaf key={leaf.y} {...leaf} />
      ))}
      <Blossom cx={r1(50 + Math.sin(60 / 34) * 26)} cy={60} r={6} soft />
      <Blossom cx={r1(50 + Math.sin(150 / 34) * 26)} cy={150} r={7} />
      <Blossom cx={r1(50 + Math.sin(240 / 34) * 26)} cy={240} r={6} soft />
    </symbol>
  );
}

const RING_BLOSSOMS = Array.from({ length: 12 }, (_, index) => {
  const angle = (index / 12) * Math.PI * 2;
  return {
    cx: r1(100 + Math.cos(angle) * 84),
    cy: r1(100 + Math.sin(angle) * 84),
    r: index % 3 === 0 ? 9 : 6,
    soft: index % 2 === 1,
  };
});

/** A ring of blossoms and leaves (the countdown's garden clock). */
function BlossomRingArt() {
  return (
    <symbol id={SYMBOL_ID.ring} viewBox="0 0 200 200">
      <circle className={styles.stem} cx={100} cy={100} r={84} fill="none" />
      {WREATH_LEAVES.filter((_, index) => index % 2 === 0).map((leaf, index) => (
        <Leaf
          key={index}
          x={r1(100 + (leaf.x - 100) * 1.05)}
          y={r1(100 + (leaf.y - 100) * 1.05)}
          angle={leaf.angle + 60}
          size={6}
        />
      ))}
      {RING_BLOSSOMS.map((blossom, index) => (
        <Blossom key={index} {...blossom} />
      ))}
    </symbol>
  );
}

/**
 * Every ornament drawn once, as SVG symbols. Rendered a single time by the Frame; each use is
 * a light `<use>` reference, which keeps the page (and its React payload) small however many
 * dividers and wreaths the scenes repeat.
 */
export function OrnamentDefs() {
  return (
    <svg width="0" height="0" aria-hidden="true" focusable="false" className={styles.defs}>
      <BlossomDef />
      <SprigArt />
      <DividerArt />
      <WreathArt />
      <BudArt />
      <GardenPathArt />
      <BlossomRingArt />
    </svg>
  );
}

const ornament = (key: keyof typeof SYMBOL_ID) =>
  function Ornament({ className }: { className?: string | undefined }) {
    return (
      <svg className={className} viewBox={VIEW_BOX[key]} aria-hidden="true" focusable="false">
        <use href={`#${SYMBOL_ID[key]}`} />
      </svg>
    );
  };

/** A curved stem with alternating leaves, ending in a blossom. */
export const Sprig = ornament('sprig');
/** Symmetric section divider: two leafy branches around a central blossom. */
export const Divider = ornament('divider');
/** Circular wreath used as the hero centrepiece when there is no photo. */
export const Wreath = ornament('wreath');
/** A single blossom, used as the marker of each milestone. */
export const Bud = ornament('bud');
/** A long winding stem with leaves and buds: the garden path the story walks down. */
export const GardenPath = ornament('path');
/** A ring of blossoms and leaves (the countdown's garden clock). */
export const BlossomRing = ornament('ring');
