import type { Migration } from './migration';

/**
 * Backup and restore. Four small tables that describe THIS phone, so none of
 * them is in a backup file:
 *
 * - `backup_settings`: the automatic backup (on and weekly until changed).
 * - `drive_link`: the Google account Android uploads to (one row while connected).
 * - `icloud_link`: one row while iCloud Drive backup is on (iPhone).
 * - `backup_uploads`: which phone files already reached the cloud; no row means waiting.
 *
 * Additive: nothing existing is touched, so no table is rebuilt and no data moves.
 * A restore needs no transform for this step, because it adds no column to a
 * table a backup carries.
 */
export const backupTables: Migration = {
  version: 3,
  sql: `
CREATE TABLE backup_settings (
  id INTEGER PRIMARY KEY CHECK (id = 1),                                      -- Always exactly one row.
  is_enabled INTEGER NOT NULL DEFAULT 1 CHECK (is_enabled IN (0, 1)),
  frequency TEXT NOT NULL DEFAULT 'weekly' CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  last_run_at INTEGER                                                         -- Epoch ms of the last automatic backup that landed; null: never.
);
INSERT INTO backup_settings (id) VALUES (1);

CREATE TABLE drive_link (
  id INTEGER PRIMARY KEY CHECK (id = 1),                                      -- One row, made on connect and deleted on disconnect.
  email TEXT NOT NULL,                                                        -- The Google account backups upload to.
  folder_id TEXT,                                                             -- The "Gradely Reviewer Backups" folder; null until the first upload.
  connected_at INTEGER NOT NULL
);

CREATE TABLE icloud_link (
  id INTEGER PRIMARY KEY CHECK (id = 1),                                      -- One row while iCloud Drive backup is on.
  enabled_at INTEGER NOT NULL
);

CREATE TABLE backup_uploads (
  file_name TEXT PRIMARY KEY,                                                 -- The file's name on this phone.
  cloud_file_id TEXT NOT NULL,                                                -- Its Drive file id, or its iCloud file name.
  uploaded_at INTEGER NOT NULL
);
`,
};
