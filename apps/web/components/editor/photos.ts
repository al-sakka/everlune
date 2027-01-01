import type { DraftPhoto } from '@/lib/editor/draft';
import type { Words } from '@/lib/language';

/**
 * Photos are prepared in the browser before upload: oriented, scaled to what the invitation
 * can show, and re-encoded as WebP (JPEG where WebP encoding is unavailable). Re-encoding
 * drops all metadata, including the location a phone embeds in its photos, and keeps uploads
 * small on mobile data.
 */

/** What went wrong with a photo, in words for the couple. */
export class PhotoError extends Error {
  constructor(readonly words: Words) {
    super(words.en);
  }
}

const UNPREPARED: Words = {
  en: 'Your browser could not prepare this photo.',
  ar: 'تعذّر على متصفحك تجهيز هذه الصورة.',
};

const decode = async (file: File): Promise<ImageBitmap | HTMLImageElement> => {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // Some formats (e.g. HEIC in Safari) decode only through <img>.
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.decoding = 'async';
      image.src = url;
      await image.decode();
      return image;
    } catch {
      throw new PhotoError({
        en: 'This file is not a photo we can open. Try a JPEG or PNG.',
        ar: 'لا يمكننا فتح هذا الملف كصورة. جرّب JPEG أو PNG.',
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  }
};

const toBlob = (canvas: HTMLCanvasElement, type: string, quality: number) =>
  new Promise<Blob | null>((resolve) => {
    canvas.toBlob(resolve, type, quality);
  });

export interface PreparedPhoto {
  readonly blob: Blob;
  readonly width: number;
  readonly height: number;
  readonly color: string;
}

/**
 * Resizes and re-encodes a photo in the browser (which also drops location data). WebP by
 * default; JPEG for childhood photos, which the AI model takes as references.
 */
export const preparePhoto = async (
  file: File,
  maxSide: number,
  format: 'webp' | 'jpeg' = 'webp',
): Promise<PreparedPhoto> => {
  if (file.size > 40 * 1024 * 1024)
    throw new PhotoError({
      en: 'This photo is larger than 40 MB.',
      ar: 'حجم هذه الصورة أكبر من 40 ميغابايت.',
    });
  const source = await decode(file);
  const naturalWidth = 'naturalWidth' in source ? source.naturalWidth : source.width;
  const naturalHeight = 'naturalHeight' in source ? source.naturalHeight : source.height;
  if (Math.min(naturalWidth, naturalHeight) < 320) {
    throw new PhotoError({
      en: 'This photo is too small. Choose one at least 320 pixels wide.',
      ar: 'هذه الصورة صغيرة جدًا. اختر صورة لا يقل عرضها عن 320 بكسل.',
    });
  }
  const scale = Math.min(1, maxSide / Math.max(naturalWidth, naturalHeight));
  const width = Math.round(naturalWidth * scale);
  const height = Math.round(naturalHeight * scale);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new PhotoError(UNPREPARED);
  context.imageSmoothingQuality = 'high';
  context.drawImage(source, 0, 0, width, height);
  if ('close' in source) source.close();

  // Average colour, painted while the photo loads on the invitation.
  const sample = document.createElement('canvas');
  sample.width = sample.height = 8;
  const sampleContext = sample.getContext('2d');
  let color = '#d9cfc7';
  if (sampleContext) {
    sampleContext.drawImage(canvas, 0, 0, 8, 8);
    const data = sampleContext.getImageData(0, 0, 8, 8).data;
    const sum = [0, 0, 0];
    for (let i = 0; i < data.length; i += 4) {
      sum[0] = (sum[0] ?? 0) + (data[i] ?? 0);
      sum[1] = (sum[1] ?? 0) + (data[i + 1] ?? 0);
      sum[2] = (sum[2] ?? 0) + (data[i + 2] ?? 0);
    }
    color = `#${sum
      .map((channel) =>
        Math.round(channel / 64)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')}`;
  }

  let blob = format === 'webp' ? await toBlob(canvas, 'image/webp', 0.84) : null;
  if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', 0.9);
  if (!blob) throw new PhotoError(UNPREPARED);
  // Safari's engine (WebKit) can send a canvas-made blob before its bytes are ready, so the
  // server receives an empty file, most often when several photos are prepared at once. A
  // copy held in memory always uploads whole.
  const bytes = await blob.arrayBuffer();
  if (bytes.byteLength === 0) throw new PhotoError(UNPREPARED);
  blob = new Blob([bytes], { type: blob.type });
  return { blob, width, height, color };
};

/** Uploads a prepared photo, reporting progress (0–1). */
export const uploadPhoto = (
  invitation: string,
  photo: PreparedPhoto,
  {
    isPrivate = false,
    onProgress,
  }: { isPrivate?: boolean; onProgress?: (fraction: number) => void } = {},
): Promise<DraftPhoto> =>
  new Promise((resolve, reject) => {
    const form = new FormData();
    form.set('invitation', invitation);
    if (isPrivate) form.set('private', '1');
    form.set('file', photo.blob, photo.blob.type === 'image/webp' ? 'photo.webp' : 'photo.jpg');
    const request = new XMLHttpRequest();
    request.open('POST', '/api/uploads');
    request.responseType = 'json';
    request.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress?.(event.loaded / event.total);
    };
    request.onload = () => {
      const body = request.response as {
        key?: string;
        width?: number;
        height?: number;
        error?: Words;
      } | null;
      if (request.status === 200 && body?.key && body.width && body.height) {
        resolve({ key: body.key, width: body.width, height: body.height, color: photo.color });
      } else {
        reject(
          new PhotoError(
            body?.error ?? {
              en: 'The upload failed. Please try again.',
              ar: 'فشل رفع الصورة. حاول مرة أخرى.',
            },
          ),
        );
      }
    };
    request.onerror = () => {
      reject(
        new PhotoError({
          en: 'The upload failed. Check your connection and try again.',
          ar: 'فشل رفع الصورة. تحقق من اتصالك ثم حاول مرة أخرى.',
        }),
      );
    };
    request.send(form);
  });

export const photoUrl = (photo: DraftPhoto): string => `/media/${photo.key}`;
