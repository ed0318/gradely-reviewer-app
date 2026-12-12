import { openDatabase } from '@/db/client';
import type { AutoBackupSetting } from '@/db/records';
import { getBackupSetting } from '@/db/repositories/backupSettings';
import type { QueryKey } from '@/lib/query/queryKeys';
import { listBackups, type BackupFile } from './backupFiles';
import { readCloudStatus, type CloudStatus } from './cloudStatus';

/** The automatic backup setting, with the time it last ran. Read when the Backup screen opens and when a backup, an upload or a restore marks it stale. */
export const BACKUP_SETTING_KEY: QueryKey = ['settings', 'backup'];
/** The cloud card: connected or not, what is waiting, when a file last reached it. Read on every return to the screen (iOS may have finished sending a file). */
export const CLOUD_STATUS_KEY: QueryKey = ['backup', 'cloud'];
/** The backups on this phone. Read on every return to the screen (the file system can change outside the app). */
export const BACKUP_FILES_KEY: QueryKey = ['backup', 'files'];

export const readBackupSettingNow = async (): Promise<AutoBackupSetting> => getBackupSetting(await openDatabase());

/** Null when the cloud is not on. A failed read is told in the log, then left to the layer, which keeps what the card showed. */
export async function readCloudStatusNow(): Promise<CloudStatus | null> {
  try {
    return await readCloudStatus();
  } catch (error) {
    console.warn('[reviewer] the cloud status could not be read', error);
    throw error;
  }
}

export async function readBackupFilesNow(): Promise<BackupFile[]> {
  try {
    return await listBackups();
  } catch (error) {
    console.warn('[reviewer] the backups on this phone could not be read', error);
    throw error;
  }
}
