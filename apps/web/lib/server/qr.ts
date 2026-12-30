import { encode } from 'uqr';

/** A QR code as one SVG path, on a grid of `size` squares a side. */
export interface QrCode {
  readonly size: number;
  readonly path: string;
}

/** Drawn on the server, so that no page has to load the encoder. Includes its quiet border. */
export const qrCode = (text: string): QrCode => {
  // Repairs up to a quarter of the code, as InstaPay's logo covers the middle.
  const { data, size } = encode(text, { ecc: 'Q', border: 4 });
  const path = data
    .flatMap((row, y) => row.map((dark, x) => (dark ? `M${String(x)} ${String(y)}h1v1h-1z` : '')))
    .join('');
  return { size, path };
};
