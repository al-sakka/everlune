/**
 * Identifies an uploaded image by its bytes (never by its name or declared type) and reads
 * its pixel dimensions from the header. Only JPEG, PNG and WebP are accepted: the editor
 * re-encodes every photo in the browser before upload, so anything else is unexpected.
 */

export interface ImageInfo {
  readonly type: 'image/jpeg' | 'image/png' | 'image/webp';
  readonly extension: 'jpg' | 'png' | 'webp';
  readonly width: number;
  readonly height: number;
}

const ascii = (bytes: Uint8Array, start: number, length: number): string =>
  String.fromCharCode(...bytes.subarray(start, start + length));

const u16be = (b: Uint8Array, i: number) => ((b[i] ?? 0) << 8) | (b[i + 1] ?? 0);
const u16le = (b: Uint8Array, i: number) => (b[i] ?? 0) | ((b[i + 1] ?? 0) << 8);
const u24le = (b: Uint8Array, i: number) => u16le(b, i) | ((b[i + 2] ?? 0) << 16);
const u32be = (b: Uint8Array, i: number) => ((u16be(b, i) << 16) >>> 0) + u16be(b, i + 2);

const png = (b: Uint8Array): ImageInfo | undefined => {
  if (b.length < 24 || u32be(b, 0) !== 0x89504e47 || ascii(b, 12, 4) !== 'IHDR') return undefined;
  return { type: 'image/png', extension: 'png', width: u32be(b, 16), height: u32be(b, 20) };
};

const jpeg = (b: Uint8Array): ImageInfo | undefined => {
  if (b[0] !== 0xff || b[1] !== 0xd8) return undefined;
  let i = 2;
  while (i + 9 < b.length) {
    if (b[i] !== 0xff) return undefined;
    const marker = b[i + 1] ?? 0;
    // Start-of-frame markers (baseline, progressive, …), excluding DHT/JPG/DAC.
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
      return {
        type: 'image/jpeg',
        extension: 'jpg',
        height: u16be(b, i + 5),
        width: u16be(b, i + 7),
      };
    }
    i += 2 + u16be(b, i + 2);
  }
  return undefined;
};

const webp = (b: Uint8Array): ImageInfo | undefined => {
  if (b.length < 30 || ascii(b, 0, 4) !== 'RIFF' || ascii(b, 8, 4) !== 'WEBP') return undefined;
  const chunk = ascii(b, 12, 4);
  const info = (width: number, height: number): ImageInfo => ({
    type: 'image/webp',
    extension: 'webp',
    width,
    height,
  });
  if (chunk === 'VP8 ') return info(u16le(b, 26) & 0x3fff, u16le(b, 28) & 0x3fff);
  if (chunk === 'VP8L') {
    const bits = (b[21] ?? 0) | ((b[22] ?? 0) << 8) | ((b[23] ?? 0) << 16) | ((b[24] ?? 0) << 24);
    return info((bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1);
  }
  if (chunk === 'VP8X') return info(u24le(b, 24) + 1, u24le(b, 27) + 1);
  return undefined;
};

export const imageInfo = (bytes: Uint8Array): ImageInfo | undefined => {
  const info = png(bytes) ?? jpeg(bytes) ?? webp(bytes);
  return info && info.width > 0 && info.height > 0 ? info : undefined;
};
