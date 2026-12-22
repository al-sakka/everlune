import type { ImageResolver } from '@everlune/invitation-core';
import { getImageProps } from 'next/image';

/**
 * Next.js image optimisation as an engine `ImageResolver`.
 *
 * Root-relative (first-party) media goes through the Next optimiser: AVIF/WebP negotiation,
 * resizing and long-lived caching. Candidates wider than the source are dropped (no upscaling).
 * Remote https media is passed through untouched until an image CDN loader is configured —
 * routing arbitrary customer URLs through our optimiser would turn it into an open proxy.
 */
export const nextImageResolver: ImageResolver = (asset) => {
  if (!asset.src.startsWith('/')) return { src: asset.src };

  const { props } = getImageProps({
    src: asset.src,
    width: asset.width,
    height: asset.height,
    alt: '',
    // '1vw' makes Next emit candidates for every configured width; templates supply `sizes`.
    sizes: '1vw',
    quality: 82,
  });

  const candidates = (props.srcSet ?? '')
    .split(', ')
    .filter(Boolean)
    .map((candidate) => ({ candidate, width: Number(/ (\d+)w$/.exec(candidate)?.[1] ?? 0) }));
  const useful = candidates.filter((c) => c.width <= asset.width);
  // Always keep the smallest candidate that covers the full source width.
  const cover = candidates.find((c) => c.width > asset.width);
  const selected = cover ? [...useful, cover] : useful;

  return {
    src: props.src,
    ...(selected.length > 0 ? { srcSet: selected.map((c) => c.candidate).join(', ') } : {}),
  };
};
