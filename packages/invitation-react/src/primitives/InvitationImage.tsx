import type { ResolvedImage } from '@everlune/invitation-core';
import type { CSSProperties } from 'react';

export interface InvitationImageProps {
  readonly image: ResolvedImage;
  /**
   * The rendered width hint for responsive selection, e.g. `(min-width: 48rem) 50vw, 100vw`.
   * Required: the template knows its layout, the engine does not.
   */
  readonly sizes: string;
  /** Above-the-fold images (the hero): eager loading with high fetch priority. */
  readonly priority?: boolean | undefined;
  readonly className?: string | undefined;
}

/**
 * The only way templates render images. Guarantees intrinsic dimensions (no layout shift),
 * responsive `srcset`, lazy loading below the fold, async decoding and a placeholder color.
 */
export function InvitationImage({
  image,
  sizes,
  priority = false,
  className,
}: InvitationImageProps) {
  const style: CSSProperties = { objectPosition: image.objectPosition };
  if (image.placeholderColor) style.backgroundColor = image.placeholderColor;
  return (
    <img
      src={image.src}
      srcSet={image.srcSet}
      sizes={image.srcSet ? sizes : undefined}
      width={image.width}
      height={image.height}
      alt={image.alt}
      loading={priority ? 'eager' : 'lazy'}
      fetchPriority={priority ? 'high' : 'auto'}
      decoding={priority ? 'auto' : 'async'}
      className={className}
      style={style}
    />
  );
}
