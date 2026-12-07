import { queueWrite } from '@/db/client';
import { getProfile } from '@/db/repositories/account';
import { readBackupTables } from '@/db/repositories/backupRestore';
import { stopIfCancelled } from './backupErrors';
import type { BackupPayload } from './backupPayload';
import { readPhotoForBackup } from './backupPhoto';

/** What the caller may hook into while the tables are read. */
export type BuildBackupOptions = {
  /** How much of the reading is done, 0 to 1, after each table. */
  onProgress?: (fraction: number) => void;
  /** Aborting stops the read between tables. */
  signal?: AbortSignal;
};

/**
 * Everything a backup holds, read from the database as it is now.
 *
 * The read runs through the write queue, not beside it: ten tables are read one
 * after another, and a save landing between two of them could leave a question
 * whose topic was never read. Waiting for the queue means every save before this
 * is in, and none lands during it.
 */
export async function buildBackupPayload(options: BuildBackupOptions = {}): Promise<BackupPayload> {
  const { onProgress, signal } = options;
  const { contents, photoPath } = await queueWrite(async (database) => {
    const read = await readBackupTables(database, (tablesRead, tableCount) => {
      stopIfCancelled(signal);
      onProgress?.(tablesRead / tableCount);
    });
    return { contents: read, photoPath: (await getProfile(database))?.photoPath ?? null };
  });
  stopIfCancelled(signal);
  return { ...contents, photo: await readPhotoForBackup(photoPath) };
}
