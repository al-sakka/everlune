import type { ObjectBucket, StoredObject } from './types';

/*
 * Photos in Cloudflare Workers KV, behind the same interface as R2 (ObjectBucket). KV's free
 * plan needs no card: 1 GB of storage, 1,000 writes and 100,000 reads a day, values up to
 * 25 MiB (uploads are capped at 8 MB). Moving to R2 later is a configuration change: bind a
 * bucket as MEDIA and it is used instead (lib/server/platform/index.ts).
 *
 * KV is eventually consistent across locations: a photo is readable at once where it was
 * written, and elsewhere within about a minute. Keys are never reused (every upload gets a new
 * random key), so a stale read can only ever be "not found yet", never an old photo.
 */

interface PhotoMetadata {
  readonly contentType?: string;
  readonly size?: number;
}

/** The subset of Cloudflare's KVNamespace binding used here. */
export interface KvNamespace {
  put(
    key: string,
    value: ArrayBuffer | ArrayBufferView,
    options?: { metadata?: PhotoMetadata },
  ): Promise<void>;
  getWithMetadata(
    key: string,
    options: { type: 'stream' },
  ): Promise<{ value: ReadableStream<Uint8Array> | null; metadata: PhotoMetadata | null }>;
  delete(key: string): Promise<void>;
}

export class KvBucket implements ObjectBucket {
  constructor(private readonly kv: KvNamespace) {}

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<void> {
    const contentType = options?.httpMetadata?.contentType;
    await this.kv.put(key, value, {
      metadata: { ...(contentType ? { contentType } : {}), size: value.byteLength },
    });
  }

  async get(key: string): Promise<StoredObject | null> {
    const { value, metadata } = await this.kv.getWithMetadata(key, { type: 'stream' });
    if (!value) return null;
    return {
      body: value,
      size: metadata?.size ?? 0,
      ...(metadata?.contentType ? { httpMetadata: { contentType: metadata.contentType } } : {}),
    };
  }

  async delete(keys: string | string[]): Promise<void> {
    await Promise.all((Array.isArray(keys) ? keys : [keys]).map((key) => this.kv.delete(key)));
  }
}
