import type { ResolvedImage } from '../models/render-context';
import type { ImageAsset } from '../schemas/image';

/**
 * Maps an image asset to deliverable URLs. Hosts plug in their optimiser here (Next.js image
 * optimisation, an image CDN, ...). The default serves the original file untouched.
 */
export type ImageResolver = (asset: ImageAsset) => {
  readonly src: string;
  readonly srcSet?: string;
};

export const passthroughImageResolver: ImageResolver = (asset) => ({ src: asset.src });

export const resolveImage = (asset: ImageAsset, resolver: ImageResolver): ResolvedImage => {
  const { src, srcSet } = resolver(asset);
  const focal = asset.focalPoint ?? { x: 50, y: 50 };
  return {
    src,
    ...(srcSet === undefined ? {} : { srcSet }),
    width: asset.width,
    height: asset.height,
    alt: asset.alt,
    objectPosition: `${focal.x}% ${focal.y}%`,
    ...(asset.placeholderColor === undefined ? {} : { placeholderColor: asset.placeholderColor }),
  };
};
