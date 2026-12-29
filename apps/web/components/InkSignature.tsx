import { type Ink, inkBounds, inkPaths } from '@/lib/invite/ink';

/** The couple's handwritten signature, in the colour of the text around it. */
export function InkSignature({
  ink,
  label,
  className,
}: {
  readonly ink: Ink;
  readonly label: string;
  readonly className?: string | undefined;
}) {
  const { x, y, width, height } = inkBounds(ink);
  return (
    <svg
      role="img"
      aria-label={label}
      className={className}
      viewBox={[x, y, width, height].join(' ')}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {inkPaths(ink).map((path) => (
        <path key={path.width} d={path.d} strokeWidth={path.width} />
      ))}
    </svg>
  );
}
