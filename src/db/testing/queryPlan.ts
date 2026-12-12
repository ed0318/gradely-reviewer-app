import type { SQLiteBindValue } from 'expo-sqlite';
import type { TestDatabase } from './memoryDatabase';

/** A statement a repository sent, with its bindings. */
export type SentStatement = { sql: string; params: SQLiteBindValue[] };

/**
 * Runs `read`, records every SELECT it sends through `getAllAsync` / `getFirstAsync`, and returns each one's
 * `EXPLAIN QUERY PLAN` as one line (`detail | detail | …`). Tests only: never import this from app code.
 */
export async function explainReads(database: TestDatabase, read: () => Promise<unknown>): Promise<string[]> {
  const sent: SentStatement[] = [];
  const readAll = database.getAllAsync;
  const readFirst = database.getFirstAsync;
  database.getAllAsync = ((sql: string, ...params: SQLiteBindValue[]) => (sent.push({ sql, params }), readAll.call(database, sql, ...params))) as typeof database.getAllAsync;
  database.getFirstAsync = ((sql: string, ...params: SQLiteBindValue[]) => (sent.push({ sql, params }), readFirst.call(database, sql, ...params))) as typeof database.getFirstAsync;
  try {
    await read();
  } finally {
    database.getAllAsync = readAll;
    database.getFirstAsync = readFirst;
  }
  return sent.map(({ sql, params }) =>
    (database.raw.prepare(`EXPLAIN QUERY PLAN ${sql}`).all(...params) as Array<{ detail: string }>).map((row) => row.detail).join(' | '),
  );
}

/** A full scan of a table (not a covering-index scan): `SCAN alias` with no `USING` after it. */
export const FULL_TABLE_SCAN = /SCAN \w+(?! USING)( |$)/;
