import type { SQLiteBindValue, SQLiteDatabase } from 'expo-sqlite';
import type { BackupPayload } from '@/features/backup/backupPayload';
import { MIGRATIONS, MIN_RESTORABLE_SCHEMA, SCHEMA_VERSION } from '../migrations';
import { countChargingAttempts } from './attempts';
import { getSettings } from './account';
import { BACKUP_TABLES, readAllLocalTables } from './localData';
import { serverNow } from '@/lib/serverClock';

/**
 * What a backup file holds, read from the database and written back.
 *
 * Restoring replaces: every backed-up table is emptied and refilled from the
 * file, in one transaction. A row the schema refuses (a CHECK, a broken link, a
 * missing required value) throws, and the transaction puts everything back. The
 * account, the points caches and this phone's own tables are never touched.
 */

export type BackupContents = Pick<BackupPayload, 'schemaVersion' | 'tables' | 'settings'>;

/** The tables and the two settings a backup carries, read as the schema stores them. `onTableRead` may throw to stop between tables. */
export async function readBackupTables(
  database: SQLiteDatabase,
  onTableRead?: (tablesRead: number, tableCount: number) => void,
): Promise<BackupContents> {
  const tables = await readAllLocalTables(database, onTableRead);
  const settings = await getSettings(database);
  return {
    schemaVersion: SCHEMA_VERSION,
    tables,
    settings: { lowPointsAlertOn: settings.lowPointsAlertOn ? 1 : 0, lowPointsThresholdUnits: settings.lowPointsThresholdUnits },
  };
}

/** An exam charge is still being confirmed, so a restore would lose the attempt the server is charging for. An `unconfirmed` one is settled (terminal) and does not count. */
export async function hasPendingCharge(database: SQLiteDatabase): Promise<boolean> {
  return (await countChargingAttempts(database)) > 0;
}

/** Why a backup's contents could not be restored. The caller turns it into words. */
export type BackupContentReason = 'damaged' | 'newer' | 'too-old' | 'pending-charge';

export class BackupContentError extends Error {
  constructor(readonly reason: BackupContentReason) {
    super(`The backup could not be restored (${reason}).`);
    this.name = 'BackupContentError';
  }
}

type CleanRow = Record<string, SQLiteBindValue>;

function isBindValue(value: unknown): value is SQLiteBindValue {
  return value === null || typeof value === 'string' || (typeof value === 'number' && Number.isFinite(value));
}

/** A row from the file, kept to the table's current columns, or an error for a value no column can hold. */
function cleanRow(row: unknown, columns: ReadonlySet<string>): CleanRow {
  if (typeof row !== 'object' || row === null || Array.isArray(row)) throw new BackupContentError('damaged');
  const clean: CleanRow = {};
  for (const [name, value] of Object.entries(row)) {
    if (!columns.has(name)) continue;
    if (!isBindValue(value)) throw new BackupContentError('damaged');
    clean[name] = value;
  }
  if (Object.keys(clean).length === 0) throw new BackupContentError('damaged');
  return clean;
}

/**
 * Refuses a file the app cannot read, and brings an older one up to this schema.
 * A newer file is refused ("update the app"), and so is one older than
 * `MIN_RESTORABLE_SCHEMA`. In between, each later migration's own `backup`
 * transform runs in order, as the same step reshaped the database.
 */
function bringToCurrentSchema(contents: BackupContents): void {
  const version = contents.schemaVersion;
  if (!Number.isInteger(version) || version < 1) throw new BackupContentError('damaged');
  if (version > SCHEMA_VERSION) throw new BackupContentError('newer');
  if (version < MIN_RESTORABLE_SCHEMA) throw new BackupContentError('too-old');
  if (typeof contents.tables !== 'object' || contents.tables === null || Array.isArray(contents.tables)) throw new BackupContentError('damaged');
  try {
    for (const migration of MIGRATIONS) {
      if (migration.version > version) migration.backup?.(contents.tables);
    }
  } catch (error) {
    console.warn('[reviewer] a backup could not be brought to this version', error);
    throw new BackupContentError('damaged');
  }
}

async function readColumnNames(database: SQLiteDatabase, table: string): Promise<Set<string>> {
  const columns = await database.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`);
  return new Set(columns.map((column) => column.name));
}

/** SQLite allows 32,766 bound values in a statement; this stays well under it. */
const BINDS_PER_STATEMENT = 4000;

async function insertRows(database: SQLiteDatabase, table: string, columns: readonly string[], rows: readonly CleanRow[]): Promise<void> {
  const rowsPerStatement = Math.max(1, Math.floor(BINDS_PER_STATEMENT / columns.length));
  const tuple = `(${columns.map(() => '?').join(', ')})`;
  for (let start = 0; start < rows.length; start += rowsPerStatement) {
    const chunk = rows.slice(start, start + rowsPerStatement);
    await database.runAsync(
      `INSERT INTO ${table} (${columns.join(', ')}) VALUES ${chunk.map(() => tuple).join(', ')}`,
      chunk.flatMap((row) => columns.map((column) => row[column])),
    );
  }
}

/** Inserts a table's rows, a statement for each run of rows that name the same columns. A refused row is a damaged backup. */
async function insertTable(database: SQLiteDatabase, table: string, rows: readonly CleanRow[], columnOrder: readonly string[]): Promise<void> {
  let run: { columns: string[]; rows: CleanRow[] } | null = null;
  const flush = async () => {
    if (!run) return;
    try {
      await insertRows(database, table, run.columns, run.rows);
    } catch (error) {
      console.warn(`[reviewer] a ${table} row could not be restored`, error);
      throw new BackupContentError('damaged');
    }
    run = null;
  };
  for (const row of rows) {
    const columns = columnOrder.filter((column) => column in row);
    if (run && run.columns.length === columns.length && run.columns.every((column, index) => column === columns[index])) {
      run.rows.push(row);
    } else {
      await flush();
      run = { columns, rows: [row] };
    }
  }
  await flush();
}

export type RestoreOptions = {
  /** The profile photo's new path, saved in the same transaction. Absent: the photo is left alone. */
  photoPath?: string | null;
  /** The restore time, epoch ms. Defaults to now. */
  now?: number;
};

/**
 * Replaces the person's topics, questions, exams and attempts with the backup's.
 * Returns how many rows each table received.
 *
 * Also: the low-points setting comes back from the backup (when it has one) and
 * the alert re-arms; every attempt's reminder id is forgotten, because an id
 * from another phone means nothing on this one (the caller reschedules); and
 * every restored `charging` attempt is marked as sent at the restore time.
 */
export async function restoreBackupTables(
  database: SQLiteDatabase,
  contents: BackupContents,
  options: RestoreOptions = {},
): Promise<Record<string, number>> {
  bringToCurrentSchema(contents);

  // Everything is checked and trimmed to the current columns before the first write.
  const prepared: Array<{ table: string; columnOrder: string[]; rows: CleanRow[] }> = [];
  for (const table of BACKUP_TABLES) {
    const rows: unknown = contents.tables[table] ?? [];
    if (!Array.isArray(rows)) throw new BackupContentError('damaged');
    const columns = await readColumnNames(database, table);
    prepared.push({ table, columnOrder: [...columns], rows: rows.map((row) => cleanRow(row, columns)) });
  }
  const settings = contents.settings;
  if (settings !== null && settings !== undefined) {
    const isAlertOn = settings.lowPointsAlertOn === 0 || settings.lowPointsAlertOn === 1;
    if (!isAlertOn || !Number.isInteger(settings.lowPointsThresholdUnits) || settings.lowPointsThresholdUnits < 0) throw new BackupContentError('damaged');
  }

  const written: Record<string, number> = {};
  await database.withTransactionAsync(async () => {
    // Checked inside the transaction too, so a charge that began since the caller looked is not lost.
    if (await hasPendingCharge(database)) throw new BackupContentError('pending-charge');

    // Children first, so no link refuses the delete.
    for (const table of [...BACKUP_TABLES].reverse()) await database.runAsync(`DELETE FROM ${table}`);
    for (const { table, columnOrder, rows } of prepared) {
      await insertTable(database, table, rows, columnOrder);
      written[table] = rows.length;
    }

    await database.runAsync('UPDATE exam_attempts SET notification_id = NULL');
    // A waiting exam in the file may have been sent from the phone it was backed up on: from here it replays its saved count and is never counted again.
    await database.runAsync("UPDATE exam_attempts SET charge_attempted_at = ? WHERE status = 'charging' AND charge_attempted_at IS NULL", options.now ?? serverNow());
    if (settings) {
      await database.runAsync('UPDATE settings SET low_points_alert_on = ?, low_points_threshold_units = ? WHERE id = 1', settings.lowPointsAlertOn, settings.lowPointsThresholdUnits);
    }
    await database.runAsync('UPDATE settings SET low_points_alerted = 0 WHERE id = 1');
    if (options.photoPath !== undefined) await database.runAsync('UPDATE profile SET photo_path = ? WHERE id = 1', options.photoPath);
  });
  return written;
}
