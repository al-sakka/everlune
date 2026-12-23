/**
 * The slice of Cloudflare's D1 and R2 bindings the app uses. Production (Workers) passes the
 * real bindings; local development passes the SQLite/filesystem stand-in in `local.ts`.
 * Keep these signatures compatible with `D1Database` and `R2Bucket`.
 */

export type SqlValue = string | number | null;

/* eslint-disable @typescript-eslint/no-unnecessary-type-parameters -- mirrors D1's generic row API */
export interface SqlStatement {
  bind(...values: SqlValue[]): SqlStatement;
  first<T = Record<string, unknown>>(): Promise<T | null>;
  all<T = Record<string, unknown>>(): Promise<{ results: T[] }>;
  run(): Promise<{ meta: { changes: number } }>;
}
/* eslint-enable @typescript-eslint/no-unnecessary-type-parameters */

export interface SqlDatabase {
  prepare(query: string): SqlStatement;
  /** Runs the statements in one transaction. */
  batch(statements: SqlStatement[]): Promise<unknown[]>;
}

export interface StoredObject {
  readonly body: ReadableStream<Uint8Array>;
  readonly size: number;
  readonly httpMetadata?: { contentType?: string };
}

export interface ObjectBucket {
  put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<unknown>;
  get(key: string): Promise<StoredObject | null>;
  delete(keys: string | string[]): Promise<void>;
}

/** Where outgoing email goes when no provider is configured. */
export interface Outbox {
  deliver(message: { to: string; subject: string; text: string }): Promise<void>;
}

export interface Platform {
  readonly db: SqlDatabase;
  readonly media: ObjectBucket;
  /** Set on the local stand-in: emails are written to disk and the console instead of sent. */
  readonly outbox?: Outbox;
}
