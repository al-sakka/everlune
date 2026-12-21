import type { ResolvedImage } from '@everlune/invitation-core';
import type { ReactNode } from 'react';
import { InvitationImage } from '../primitives/InvitationImage';

export interface PhotoProps {
  /** The image, or undefined when the couple did not provide one. */
  readonly image: ResolvedImage | undefined;
  readonly sizes: string;
  readonly priority?: boolean | undefined;
  /** Frame/mask class from the template (shape, border, soft edge). */
  readonly className?: string | undefined;
  /**
   * Rendered in place of a missing image: a monogram, an ornament, a colour field. When absent
   * the whole photo is omitted, so a layout never shows an empty frame.
   */
  readonly fallback?: ReactNode;
  /**
   * `cover` (default) fills the frame, cropping around the focal point; `contain` shows the
   * whole photograph at its own proportions inside the frame — nothing is ever cut off.
   */
  readonly fit?: 'cover' | 'contain' | undefined;
}

/**
 * A framed photograph that fills its layer without distortion: `object-fit: cover`, anchored on
 * the image's focal point (`objectPosition`, set by the couple or defaulted per image), so
 * crops for portrait and landscape compositions keep faces inside the frame.
 */
export function Photo({ image, sizes, priority, className, fallback, fit }: PhotoProps) {
  if (!image && fallback === undefined) return null;
  return (
    <div
      className={className ? `sw-photo ${className}` : 'sw-photo'}
      data-sw-photo={image ? 'image' : 'fallback'}
      data-sw-fit={fit === 'contain' ? 'contain' : undefined}
    >
      {image ? (
        <InvitationImage image={image} sizes={sizes} priority={priority} />
      ) : (
        <div data-sw-fallback="" aria-hidden="true">
          {fallback}
        </div>
      )}
    </div>
  );
}
