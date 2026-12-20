import { z } from 'zod';
import { hexColor, mediaSource, text } from './primitives';

/**
 * An image reference. Intrinsic dimensions are mandatory so every image can reserve
 * its layout box before it loads (no layout shift).
 */
export const imageAssetSchema = z.strictObject({
  src: mediaSource,
  width: z.int().min(1).max(12000),
  height: z.int().min(1).max(12000),
  /** Required. An empty string explicitly marks the image as decorative. */
  alt: z.union([z.literal(''), text({ max: 300 })]),
  /** Point (in %) that must stay visible when the image is cropped by `object-fit: cover`. */
  focalPoint: z
    .strictObject({ x: z.number().min(0).max(100), y: z.number().min(0).max(100) })
    .optional(),
  /** Dominant color painted while the image loads. */
  placeholderColor: hexColor.optional(),
});

export type ImageAsset = z.output<typeof imageAssetSchema>;
