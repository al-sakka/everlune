/**
 * Inline SVG ornaments. Drawn with `currentColor` so they follow the theme accent, decorative
 * only (`aria-hidden`), and tiny enough to inline (no extra requests).
 */

interface OrnamentProps {
  readonly className?: string | undefined;
}

/** Engraved corner flourish, drawn for the top-start corner; CSS mirrors it for the others. */
export function Corner({ className }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M1 63V17C1 8 8 1 17 1h46" />
      <path d="M7 63V23C7 14 14 7 23 7h40" />
      <path d="M13 40c0-15 12-27 27-27" />
      <path d="M1 44c7-1 11 3 11 10M44 1c-1 7 3 11 10 11" />
      <circle cx="13" cy="13" r="2.5" fill="currentColor" stroke="none" />
      <path d="M22 22l4 4-4 4-4-4z" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Section divider: hairlines, scrolls and a faceted diamond. */
export function Divider({ className }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 240 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M0 12h88M152 12h88" />
      <path d="M88 12c3-6 9-7 12-3s-1 8-4 6M152 12c-3-6-9-7-12-3s1 8 4 6" />
      <path d="M120 2l10 10-10 10-10-10z" />
      <path d="M120 7l5 5-5 5-5-5z" fill="currentColor" stroke="none" />
      <circle cx="104" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="136" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Symmetric crest used in the ornamental hero and the closing. */
export function Crest({ className }: OrnamentProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 160 60"
      fill="none"
      stroke="currentColor"
      strokeWidth="1"
      aria-hidden="true"
      focusable="false"
    >
      <path d="M4 30h50M106 30h50" />
      <path d="M80 4l10 26-10 26-10-26z" />
      <path d="M80 14l4 16-4 16-4-16z" fill="currentColor" stroke="none" />
      <path d="M70 30c-14 0-20-12-32-12-9 0-14 7-11 13 3 5 11 3 10-3" />
      <path d="M90 30c14 0 20-12 32-12 9 0 14 7 11 13-3 5-11 3-10-3" />
      <path d="M70 30c-10 0-16 9-26 9M90 30c10 0 16 9 26 9" />
      <circle cx="58" cy="30" r="1.8" fill="currentColor" stroke="none" />
      <circle cx="102" cy="30" r="1.8" fill="currentColor" stroke="none" />
    </svg>
  );
}
