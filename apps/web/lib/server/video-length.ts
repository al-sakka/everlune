/** The body's length in bytes: a range says it in `Content-Range`, a whole file in `Content-Length`. */
export const videoLength = (response: Response): number | undefined => {
  const range = /^bytes (\d+)-(\d+)\//.exec(response.headers.get('content-range') ?? '');
  if (response.status === 206 && range) return Number(range[2]) - Number(range[1]) + 1;
  const length = response.headers.get('content-length');
  return length && /^\d+$/.test(length) ? Number(length) : undefined;
};

/**
 * Gives a video back its `Content-Length`. The OpenNext adapter answers with a plain stream, and
 * Cloudflare drops the header from those; the video player on iPhone needs it. `sized` makes a
 * stream of a known length (Cloudflare's `FixedLengthStream`), the only kind that keeps it.
 */
export const withVideoLength = (
  response: Response,
  sized: (length: number) => TransformStream<Uint8Array, Uint8Array>,
): Response => {
  if (!response.body || !response.headers.get('content-type')?.startsWith('video/')) {
    return response;
  }
  const length = videoLength(response);
  if (length === undefined) return response;
  const headers = new Headers(response.headers);
  headers.set('Content-Length', String(length));
  return new Response(response.body.pipeThrough(sized(length)), {
    status: response.status,
    headers,
  });
};
