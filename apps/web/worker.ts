// @ts-expect-error: written by `opennextjs-cloudflare build`, after the type check.
import openNext from './.open-next/worker.js';
import { withVideoLength } from './lib/server/video-length';

/** Part of the Workers runtime. */
declare const FixedLengthStream: new (length: number) => TransformStream<Uint8Array, Uint8Array>;

type Fetch = (request: Request, env: unknown, ctx: unknown) => Promise<Response>;
const { fetch: serve } = openNext as { fetch: Fetch };

/** The deployed Worker: the site as OpenNext builds it, with videos that iPhones can play. */
const worker = {
  async fetch(request: Request, env: unknown, ctx: unknown): Promise<Response> {
    return withVideoLength(
      await serve(request, env, ctx),
      (length) => new FixedLengthStream(length),
    );
  },
};

export default worker;
