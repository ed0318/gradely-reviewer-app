import type { SQLiteDatabase } from 'expo-sqlite';
import type { AutoBackupFrequency, AutoBackupSetting } from '../records';
import { toSqlBoolean } from './sqlPlaceholders';

/** The automatic backup preference: one row, `id = 1`, seeded on and weekly. */

type BackupSettingRow = { is_enabled: number; frequency: AutoBackupFrequency; last_run_at: number | null };

export const DEFAULT_BACKUP_SETTING: AutoBackupSetting = { isEnabled: true, frequency: 'weekly', lastRunAt: null };

export async function getBackupSetting(database: SQLiteDatabase): Promise<AutoBackupSetting> {
  const row = await database.getFirstAsync<BackupSettingRow>('SELECT is_enabled, frequency, last_run_at FROM backup_settings WHERE id = 1');
  if (!row) return { ...DEFAULT_BACKUP_SETTING };
  return { isEnabled: row.is_enabled === 1, frequency: row.frequency, lastRunAt: row.last_run_at };
}

/** Turns automatic backups on or off, or changes how often. Returns whether anything was written. */
export async function saveBackupSetting(
  database: SQLiteDatabase,
  patch: Partial<Pick<AutoBackupSetting, 'isEnabled' | 'frequency'>>,
): Promise<boolean> {
  const current = await getBackupSetting(database);
  const isEnabled = toSqlBoolean(patch.isEnabled ?? current.isEnabled);
  const frequency = patch.frequency ?? current.frequency;
  const result = await database.runAsync(
    'UPDATE backup_settings SET is_enabled = ?, frequency = ? WHERE id = 1 AND (is_enabled IS NOT ? OR frequency IS NOT ?)',
    isEnabled,
    frequency,
    isEnabled,
    frequency,
  );
  return result.changes > 0;
}

/** Records when an automatic backup landed; the next one is due a frequency later. */
export async function stampAutoBackup(database: SQLiteDatabase, nowMs: number): Promise<boolean> {
  const result = await database.runAsync('UPDATE backup_settings SET last_run_at = ? WHERE id = 1 AND last_run_at IS NOT ?', nowMs, nowMs);
  return result.changes > 0;
}

/** Back to on and weekly with no run on record: what the next person on a handed-over phone starts with. */
export async function resetBackupSetting(database: SQLiteDatabase): Promise<void> {
  await database.runAsync("UPDATE backup_settings SET is_enabled = 1, frequency = 'weekly', last_run_at = NULL WHERE id = 1");
}
