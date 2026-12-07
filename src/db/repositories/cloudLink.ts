import type { SQLiteDatabase } from 'expo-sqlite';
import type { DriveLink } from '../records';
import { buildPlaceholders } from './sqlPlaceholders';

/**
 * The person's cloud, as this phone knows it. Google Drive (Android): which
 * Google account backups upload to and the folder they go in. iCloud Drive
 * (iPhone): whether it is on. For both, which backup files already landed.
 * None of it is in a backup: it describes this phone, not the person's work.
 */

export async function getDriveLink(database: SQLiteDatabase): Promise<DriveLink | null> {
  const row = await database.getFirstAsync<{ email: string; folder_id: string | null; connected_at: number }>(
    'SELECT email, folder_id, connected_at FROM drive_link WHERE id = 1',
  );
  return row ? { email: row.email, folderId: row.folder_id, connectedAt: row.connected_at } : null;
}

/**
 * Connects Drive for `email`. Reconnecting the same Google account keeps the
 * folder and what was uploaded; a different account starts over, since nothing
 * is in its Drive yet. Returns whether anything was written.
 */
export async function linkDrive(database: SQLiteDatabase, email: string, now: number): Promise<boolean> {
  const current = await getDriveLink(database);
  if (current?.email === email) return false;
  await database.withTransactionAsync(async () => {
    if (current) await database.runAsync('DELETE FROM backup_uploads');
    await database.runAsync(
      `INSERT INTO drive_link (id, email, folder_id, connected_at) VALUES (1, ?, NULL, ?)
       ON CONFLICT (id) DO UPDATE SET email = excluded.email, folder_id = NULL, connected_at = excluded.connected_at`,
      email,
      now,
    );
  });
  return true;
}

/**
 * Stops uploading. What was uploaded is remembered, so connecting the same
 * account again does not send every file a second time.
 */
export async function unlinkDrive(database: SQLiteDatabase): Promise<boolean> {
  const result = await database.runAsync('DELETE FROM drive_link WHERE id = 1');
  return result.changes > 0;
}

export async function setDriveFolder(database: SQLiteDatabase, folderId: string): Promise<boolean> {
  const result = await database.runAsync('UPDATE drive_link SET folder_id = ? WHERE id = 1 AND folder_id IS NOT ?', folderId, folderId);
  return result.changes > 0;
}

/** Whether iCloud Drive backup is on (iPhone). */
export async function getICloudOn(database: SQLiteDatabase): Promise<boolean> {
  return (await database.getFirstAsync<{ id: number }>('SELECT id FROM icloud_link WHERE id = 1')) !== null;
}

/** Turns iCloud Drive backup on or off. Returns whether anything was written. */
export async function setICloudOn(database: SQLiteDatabase, isOn: boolean, now: number): Promise<boolean> {
  const result = isOn
    ? await database.runAsync('INSERT OR IGNORE INTO icloud_link (id, enabled_at) VALUES (1, ?)', now)
    : await database.runAsync('DELETE FROM icloud_link WHERE id = 1');
  return result.changes > 0;
}

/** Of these file names, the ones already in the cloud. */
export async function listUploadedNames(database: SQLiteDatabase, names: readonly string[]): Promise<Set<string>> {
  if (names.length === 0) return new Set();
  const rows = await database.getAllAsync<{ file_name: string }>(
    `SELECT file_name FROM backup_uploads WHERE file_name IN (${buildPlaceholders(names.length)})`,
    ...names,
  );
  return new Set(rows.map((row) => row.file_name));
}

export async function markUploaded(database: SQLiteDatabase, fileName: string, cloudFileId: string, now: number): Promise<void> {
  await database.runAsync(
    `INSERT INTO backup_uploads (file_name, cloud_file_id, uploaded_at) VALUES (?, ?, ?)
     ON CONFLICT (file_name) DO UPDATE SET cloud_file_id = excluded.cloud_file_id, uploaded_at = excluded.uploaded_at`,
    fileName,
    cloudFileId,
    now,
  );
}

/** When the last file reached the cloud, for the Backup screen. Null when none has. */
export async function getLastUploadAt(database: SQLiteDatabase): Promise<number | null> {
  const row = await database.getFirstAsync<{ at: number | null }>('SELECT MAX(uploaded_at) AS at FROM backup_uploads');
  return row?.at ?? null;
}

/**
 * Forgets every cloud link and upload record. Runs inside the caller's
 * transaction (the hand-over erase), so it opens none of its own.
 */
export async function clearCloudLinks(database: SQLiteDatabase): Promise<void> {
  await database.runAsync('DELETE FROM drive_link');
  await database.runAsync('DELETE FROM icloud_link');
  await database.runAsync('DELETE FROM backup_uploads');
}
