import type { LocalTables } from '../repositories/localData';

/**
 * One numbered schema step. `version` becomes `PRAGMA user_version` once its SQL has run.
 *
 * `backup` brings a backup written BEFORE this step up to it: it receives the
 * backup's tables and reshapes them in place, the way the step reshaped the
 * database. A step that adds a column with a default, or touches no table a
 * backup carries, needs none (a restore fills a missing column with its default).
 */
export type Migration = { version: number; sql: string; backup?: (tables: LocalTables) => void };
