import { openDatabase } from '@/db/client';
import type { AutoBackupSetting } from '@/db/records';
import { getBackupSetting } from '@/db/repositories/backupSettings';
import type { QueryKey } from '@/lib/query/queryKeys';
import { getBackupsChangeVersion } from './backupChangeSignal';
import { listBackups, type BackupFile } from './backupFiles';
import { readCloudStatus, readIsCloudOn, type CloudStatus } from './cloudStatus';

/** The automatic backup setting, with the time it last ran. Read when the Backup screen opens and when a backup, an upload or a restore marks it stale. */
export const BACKUP_SETTING_KEY: QueryKey = ['settings', 'backup'];
/** The cloud card: connected or not, what is waiting, when a file last reached it. Read on every return to the screen (iOS may have finished sending a file). */
export const CLOUD_STATUS_KEY: QueryKey = ['backup', 'cloud'];
/** The backups on this phone. Read on every return to the screen (the file system can change outside the app). */
export const BACKUP_FILES_KEY: QueryKey = ['backup', 'files'];

export const readBackupSettingNow = async (): Promise<AutoBackupSetting> => getBackupSetting(await openDatabase());

/** The folder listing the reads of this turn of the event loop share, and the backups change count it started at. */
let sharedListing: { version: number; listing: Promise<BackupFile[]> } | null = null;

/**
 * The phone's backups folder, listed once for the cloud card and the files list when they read together (every
 * return to the screen, a backup announced): reads that start in the same turn of the event loop share one listing. A
 * read after that lists again, so a newer read is never answered from an older listing, and so does a read that
 * starts after the backups changed in the same turn.
 */
function listBackupFolderOnce(): Promise<BackupFile[]> {
  const version = getBackupsChangeVersion();
  if (sharedListing !== null && sharedListing.version === version) return sharedListing.listing;
  const mine = { version, listing: listBackups() };
  sharedListing = mine;
  setTimeout(() => {
    if (sharedListing === mine) sharedListing = null;
  }, 0);
  return mine.listing;
}

/**
 * Null when the cloud is not on, even if the folder listing fails: the listing starts first (so the files list can share
 * it) but is awaited only when the cloud is on. A failed read is told in the log, then left to the layer, which keeps
 * what the card showed.
 */
export async function readCloudStatusNow(): Promise<CloudStatus | null> {
  try {
    const listing = listBackupFolderOnce();
    if (!(await readIsCloudOn())) {
      listing.catch(() => undefined); // not needed for an off card; the files list reports its own failure
      return null;
    }
    return await readCloudStatus(await listing);
  } catch (error) {
    console.warn('[reviewer] the cloud status could not be read', error);
    throw error;
  }
}

export async function readBackupFilesNow(): Promise<BackupFile[]> {
  try {
    return await listBackupFolderOnce();
  } catch (error) {
    console.warn('[reviewer] the backups on this phone could not be read', error);
    throw error;
  }
}
