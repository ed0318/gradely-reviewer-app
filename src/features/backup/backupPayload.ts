import type { LocalTables } from '@/db/repositories/localData';

/**
 * What a backup holds: the person's own work and two preferences, and nothing
 * that describes this phone or the account (name, email, points, caches, the
 * cloud links). The same shape goes into a Back up now file and a hand-over file.
 */
export type BackupPayload = {
  /** `SCHEMA_VERSION` when it was written. */
  schemaVersion: number;
  /** The 10 backed-up tables, every row. */
  tables: LocalTables;
  settings: { lowPointsAlertOn: 0 | 1; lowPointsThresholdUnits: number } | null;
  /** The profile photo file's bytes; null when there is none. */
  photo: { base64Jpeg: string } | null;
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Whether something opened from a file has the shape of a payload, before it goes near the database. */
export function isBackupPayload(value: unknown): value is BackupPayload {
  if (!isPlainObject(value)) return false;
  if (typeof value.schemaVersion !== 'number' || !isPlainObject(value.tables)) return false;
  if (value.settings !== null && !isPlainObject(value.settings)) return false;
  if (value.photo !== null && !(isPlainObject(value.photo) && typeof value.photo.base64Jpeg === 'string')) return false;
  return true;
}
