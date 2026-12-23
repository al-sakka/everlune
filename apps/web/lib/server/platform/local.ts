import { mkdirSync, readdirSync, readFileSync } from 'node:fs';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, sep } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  ObjectBucket,
  Outbox,
  Platform,
  SqlDatabase,
  SqlStatement,
  SqlValue,
  StoredObject,
} from './types';

/**
 * Local stand-in for Cloudflare D1 + R2: a SQLite file (Node's built-in `node:sqlite`) and a
 * folder of objects, both under `apps/web/.data/` (gitignored). The same SQL migrations as
 * D1 are applied on open, tracked in the same `d1_migrations` table Wrangler uses.
 */

class LocalStatement implements SqlStatement {
  constructor(
    private readonly database: DatabaseSync,
    readonly query: string,
    readonly values: readonly SqlValue[] = [],
  ) {}

  bind(...values: SqlValue[]): SqlStatement {
    return new LocalStatement(this.database, this.query, values);
  }

  first<T>(): Promise<T | null> {
    const row = this.database.prepare(this.query).get(...this.values);
    return Promise.resolve((row as T | undefined) ?? null);
  }

  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- D1's row API
  all<T>(): Promise<{ results: T[] }> {
    const rows = this.database.prepare(this.query).all(...this.values);
    return Promise.resolve({ results: rows as T[] });
  }

  run(): Promise<{ meta: { changes: number } }> {
    return Promise.resolve({ meta: { changes: Number(this.runSync().changes) } });
  }

  runSync() {
    return this.database.prepare(this.query).run(...this.values);
  }
}

class LocalDatabase implements SqlDatabase {
  constructor(private readonly database: DatabaseSync) {}

  prepare(query: string): SqlStatement {
    return new LocalStatement(this.database, query);
  }

  batch(statements: SqlStatement[]): Promise<unknown[]> {
    this.database.exec('BEGIN');
    try {
      const results = statements.map((statement) => {
        if (!(statement instanceof LocalStatement)) throw new Error('Foreign statement in batch');
        return statement.runSync();
      });
      this.database.exec('COMMIT');
      return Promise.resolve(results);
    } catch (error) {
      this.database.exec('ROLLBACK');
      throw error;
    }
  }
}

class LocalBucket implements ObjectBucket {
  constructor(private readonly root: string) {}

  /** Keys are generated server-side, but never let one escape the bucket folder. */
  private path(key: string): string {
    const path = resolve(this.root, key);
    if (!path.startsWith(this.root + sep)) throw new Error('Invalid object key');
    return path;
  }

  async put(
    key: string,
    value: ArrayBuffer | Uint8Array,
    options?: { httpMetadata?: { contentType?: string } },
  ): Promise<void> {
    const path = this.path(key);
    await mkdir(dirname(path), { recursive: true });
    await writeFile(path, value instanceof Uint8Array ? value : new Uint8Array(value));
    await writeFile(
      `${path}.meta.json`,
      JSON.stringify({ contentType: options?.httpMetadata?.contentType }),
    );
  }

  async get(key: string): Promise<StoredObject | null> {
    const path = this.path(key);
    try {
      const [bytes, meta] = await Promise.all([
        readFile(path),
        readFile(`${path}.meta.json`, 'utf8').then(
          (text) => JSON.parse(text) as { contentType?: string },
          () => ({}),
        ),
      ]);
      const body = new Blob([bytes]).stream();
      return { body, size: bytes.byteLength, httpMetadata: meta };
    } catch {
      return null;
    }
  }

  async delete(keys: string | string[]): Promise<void> {
    for (const key of Array.isArray(keys) ? keys : [keys]) {
      const path = this.path(key);
      await rm(path, { force: true });
      await rm(`${path}.meta.json`, { force: true });
    }
  }
}

class LocalOutbox implements Outbox {
  constructor(private readonly root: string) {}

  async deliver(message: { to: string; subject: string; text: string }): Promise<void> {
    await mkdir(this.root, { recursive: true });
    // One file per address (latest message), so tests and developers can read the code.
    const file = join(this.root, `${message.to.replace(/[^a-z0-9@._-]/gi, '_')}.json`);
    await writeFile(file, JSON.stringify({ ...message, sentAt: Date.now() }, null, 2));
    console.warn(`[everlune] email to ${message.to} (not sent, local outbox):\n${message.text}`);
  }
}

/** Applies pending `NNNN_name.sql` migrations in order. */
export const applyMigrations = (database: DatabaseSync, directory: string): void => {
  database.exec(
    'CREATE TABLE IF NOT EXISTS d1_migrations (id INTEGER PRIMARY KEY AUTOINCREMENT, name TEXT UNIQUE, applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)',
  );
  const applied = new Set(
    database
      .prepare('SELECT name FROM d1_migrations')
      .all()
      .map((row) => String(row['name'])),
  );
  const files = readdirSync(directory)
    .filter((file) => /^\d{4}_[\w-]+\.sql$/.test(file))
    .sort();
  for (const file of files) {
    if (applied.has(file)) continue;
    database.exec('BEGIN');
    try {
      database.exec(readFileSync(join(directory, file), 'utf8'));
      database.prepare('INSERT INTO d1_migrations (name) VALUES (?)').run(file);
      database.exec('COMMIT');
    } catch (error) {
      database.exec('ROLLBACK');
      throw error;
    }
  }
};

export interface LocalPlatformOptions {
  /** Folder for the database, objects and outbox. `:memory:` keeps the database in memory. */
  readonly dataDir: string;
  readonly migrationsDir: string;
  readonly inMemory?: boolean;
}

export const createLocalPlatform = ({
  dataDir,
  migrationsDir,
  inMemory = false,
}: LocalPlatformOptions): Platform => {
  const root = resolve(dataDir);
  mkdirSync(root, { recursive: true });
  const database = new DatabaseSync(inMemory ? ':memory:' : join(root, 'everlune.sqlite'));
  database.exec('PRAGMA foreign_keys = ON');
  if (!inMemory) database.exec('PRAGMA journal_mode = WAL');
  applyMigrations(database, migrationsDir);
  return {
    db: new LocalDatabase(database),
    media: new LocalBucket(join(root, 'media')),
    outbox: new LocalOutbox(join(root, 'outbox')),
  };
};
