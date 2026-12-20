import styles from './floral.styles';

/**
 * Hand-drawn botanicals as small inline SVGs (no requests, a few dozen shapes each).
 * Colours come from theme variables through CSS classes: blossoms use `accent`, leaves and
 * stems use `primary`. All ornaments are decorative and hidden from assistive technology.
 */

const r2 = (value: number) => Math.round(value * 100) / 100;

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
    <g>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse
          key={angle}
          className={soft ? styles.petalSoft : styles.petal}
          cx={cx}
          cy={r2(cy - r * 0.55)}
          rx={r2(r * 0.42)}
          ry={r2(r * 0.6)}
          transform={`rotate(${angle} ${cx} ${cy})`}
        />
      ))}
      <circle className={styles.bloomCenter} cx={cx} cy={cy} r={r2(r * 0.26)} />
    </g>
  );
}

function Leaf({ x, y, angle, size }: { x: number; y: number; angle: number; size: number }) {
  return (
    <ellipse
      className={styles.leaf}
      cx={x}
      cy={y}
      rx={r2(size * 0.38)}
      ry={size}
      transform={`rotate(${r2(angle)} ${x} ${y})`}
    />
  );
}

/** A curved stem with alternating leaves, ending in a blossom. */
export function Sprig({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 160 90" aria-hidden="true" focusable="false">
      <path className={styles.stem} d="M8 84 C 48 76, 92 52, 132 18" fill="none" />
      <Leaf x={34} y={72} angle={-30} size={11} />
      <Leaf x={46} y={84} angle={70} size={9} />
      <Leaf x={66} y={58} angle={-40} size={12} />
      <Leaf x={80} y={70} angle={60} size={10} />
      <Leaf x={98} y={42} angle={-50} size={11} />
      <Leaf x={112} y={52} angle={45} size={9} />
      <Blossom cx={136} cy={16} r={14} />
      <Blossom cx={118} cy={30} r={7} soft />
    </svg>
  );
}

/** Symmetric section divider: two leafy branches around a central blossom. */
export function Divider({ className }: { className?: string | undefined }) {
  const leaves = [
    { x: 92, y: 20, angle: 60, size: 6 },
    { x: 78, y: 14, angle: -60, size: 6 },
    { x: 64, y: 21, angle: 70, size: 5 },
    { x: 50, y: 16, angle: -70, size: 5 },
  ];
  return (
    <svg className={className} viewBox="0 0 240 40" aria-hidden="true" focusable="false">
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
    </svg>
  );
}

const WREATH_LEAVES = Array.from({ length: 28 }, (_, index) => {
  const angle = (index / 28) * Math.PI * 2;
  const radius = index % 2 === 0 ? 80 : 70;
  return {
    x: r2(100 + Math.cos(angle) * radius),
    y: r2(100 + Math.sin(angle) * radius),
    angle: r2((angle * 180) / Math.PI + (index % 2 === 0 ? 30 : -30)),
    size: index % 3 === 0 ? 10 : 8,
  };
});

/** Circular wreath used as the hero centrepiece when there is no photo. */
export function Wreath({ className }: { className?: string | undefined }) {
  return (
    <svg className={className} viewBox="0 0 200 200" aria-hidden="true" focusable="false">
      <circle className={styles.stem} cx={100} cy={100} r={75} fill="none" />
      {WREATH_LEAVES.map((leaf) => (
        <Leaf key={`${leaf.x}-${leaf.y}`} {...leaf} />
      ))}
      <Blossom cx={44} cy={150} r={16} />
      <Blossom cx={66} cy={170} r={10} soft />
      <Blossom cx={28} cy={124} r={8} soft />
      <Blossom cx={156} cy={50} r={14} />
      <Blossom cx={170} cy={76} r={8} soft />
    </svg>
  );
}
