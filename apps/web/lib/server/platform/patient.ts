import type { SqlDatabase, SqlStatement, SqlValue } from './types';

/**
 * `next dev` reaches D1 through Wrangler's remote connection, which now and then goes silent for
 * over two minutes. Wait a few seconds instead: a question is asked once more, and a change fails,
 * so the editor can say so and save again. The deployed Worker talks to D1 directly.
 */

export const ANSWER_WITHIN_MS = 6000;

const within = <T>(work: Promise<T>, ms: number): Promise<T> => {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_resolve, reject) => {
    timer = setTimeout(() => {
      reject(new Error(`D1 did not answer within ${String(ms / 1000)} seconds`));
    }, ms);
  });
  return Promise.race([work, late]).finally(() => {
    clearTimeout(timer);
  });
};

class PatientStatement implements SqlStatement {
  constructor(
    readonly inner: SqlStatement,
    private readonly reads: boolean,
    private readonly ms: number,
  ) {}

  private async ask<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await within(work(), this.ms);
    } catch (error) {
      if (!this.reads) throw error;
      return within(work(), this.ms);
    }
  }

  bind(...values: SqlValue[]): SqlStatement {
    return new PatientStatement(this.inner.bind(...values), this.reads, this.ms);
  }
  first<T>(): Promise<T | null> {
    return this.ask(() => this.inner.first<T>());
  }
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters -- see SqlStatement
  all<T>(): Promise<{ results: T[] }> {
    return this.ask(() => this.inner.all<T>());
  }
  run(): Promise<{ meta: { changes: number } }> {
    return this.ask(() => this.inner.run());
  }
}

export const patientDatabase = (db: SqlDatabase, ms = ANSWER_WITHIN_MS): SqlDatabase => ({
  prepare: (query) => new PatientStatement(db.prepare(query), /^\s*SELECT\b/i.test(query), ms),
  batch: (statements) =>
    within(db.batch(statements.map((s) => (s instanceof PatientStatement ? s.inner : s))), ms),
});
