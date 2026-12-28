import { describe, expect, it, vi } from 'vitest';
import { patientDatabase } from './patient';
import type { SqlDatabase, SqlStatement } from './types';

const silent = () => new Promise<never>(() => undefined);

const database = (first: () => Promise<unknown>) => {
  const inner = { first, all: first, run: first } as unknown as SqlStatement;
  inner.bind = () => inner;
  const batch = vi.fn<SqlDatabase['batch']>(() => Promise.resolve([]));
  return { db: patientDatabase({ prepare: () => inner, batch }, 10), inner, batch };
};

describe('the development database', () => {
  it('asks a silent connection once more', async () => {
    const answer = vi.fn(silent).mockImplementationOnce(silent);
    answer.mockImplementationOnce(() => Promise.resolve({ n: 1 }) as Promise<never>);
    const { db } = database(answer);
    expect(await db.prepare('SELECT 1').bind(1).first()).toEqual({ n: 1 });
    expect(answer).toHaveBeenCalledTimes(2);
  });

  it('never repeats a change, and gives up instead of hanging', async () => {
    const answer = vi.fn(silent);
    const { db } = database(answer);
    await expect(db.prepare('UPDATE x SET y = 1').run()).rejects.toThrow('did not answer');
    expect(answer).toHaveBeenCalledTimes(1);
    await expect(db.prepare('SELECT 1').all()).rejects.toThrow('did not answer');
  });

  it('hands D1 its own statements in a batch', async () => {
    const { db, inner, batch } = database(silent);
    await db.batch([db.prepare('UPDATE x SET y = 1').bind(1)]);
    expect(batch).toHaveBeenCalledWith([inner]);
  });
});
