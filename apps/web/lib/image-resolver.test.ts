import { describe, expect, it } from 'vitest';
import { nextImageResolver } from './image-resolver';

const widths = (srcSet: string | undefined) =>
  (srcSet ?? '').split(', ').map((c) => Number(/ (\d+)w$/.exec(c)?.[1]));

describe('nextImageResolver', () => {
  it('routes first-party images through the optimiser with responsive candidates', () => {
    const { src, srcSet } = nextImageResolver({
      src: '/samples/hero.jpg',
      width: 2400,
      height: 1600,
      alt: '',
    });
    // Quality snaps to the configured `images.qualities` (Next defaults outside a build).
    expect(src).toMatch(/^\/_next\/image\?url=%2Fsamples%2Fhero\.jpg&w=\d+&q=\d+$/);
    expect(widths(srcSet).length).toBeGreaterThan(3);
    expect(srcSet).toContain('/_next/image?url=%2Fsamples%2Fhero.jpg');
  });

  it('never offers candidates far beyond the intrinsic width (no upscaling)', () => {
    const { srcSet } = nextImageResolver({
      src: '/samples/small.jpg',
      width: 900,
      height: 600,
      alt: '',
    });
    const candidates = widths(srcSet);
    const tooLarge = candidates.filter((w) => w > 900);
    expect(tooLarge.length).toBeLessThanOrEqual(1);
    expect(Math.max(...candidates)).toBeLessThan(2000);
  });

  it('passes remote media through untouched (no open proxy)', () => {
    expect(
      nextImageResolver({ src: 'https://cdn.example.com/a.jpg', width: 10, height: 10, alt: '' }),
    ).toEqual({
      src: 'https://cdn.example.com/a.jpg',
    });
  });
});
