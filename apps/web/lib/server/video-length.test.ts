import { describe, expect, it } from 'vitest';
import { withVideoLength } from './video-length';

const sizes: number[] = [];
const sized = (length: number) => {
  sizes.push(length);
  return new TransformStream<Uint8Array, Uint8Array>();
};
const answer = (status: number, headers: Record<string, string>, body = 'film') =>
  withVideoLength(new Response(body, { status, headers }), sized);

describe('video length', () => {
  it('takes the length of a range from Content-Range, even when Content-Length was dropped', async () => {
    const response = answer(206, {
      'Content-Type': 'video/mp4',
      'Content-Range': 'bytes 10-13/6473446',
    });
    expect(sizes.pop()).toBe(4);
    expect(response.status).toBe(206);
    expect(response.headers.get('content-length')).toBe('4');
    expect(response.headers.get('content-range')).toBe('bytes 10-13/6473446');
    expect(await response.text()).toBe('film');
  });

  it('keeps the length of a whole video', () => {
    const response = answer(200, { 'Content-Type': 'video/mp4', 'Content-Length': '4' });
    expect(sizes.pop()).toBe(4);
    expect(response.headers.get('content-length')).toBe('4');
  });

  it('leaves everything else, and videos of unknown length, alone', () => {
    for (const headers of [
      { 'Content-Type': 'text/html', 'Content-Length': '4' },
      { 'Content-Type': 'video/mp4' },
    ]) {
      const response = new Response('film', { headers });
      expect(withVideoLength(response, sized)).toBe(response);
    }
    expect(sizes).toEqual([]);
  });
});
