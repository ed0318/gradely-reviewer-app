import { openDatabase } from '@/db/client';
import { getDriveLink, getICloudOn, getLastUploadAt, listUploadedNames } from '@/db/repositories/cloudLink';
import { listBackups } from './backupFiles';
import { IS_IPHONE } from './cloudPlatform';
import { pendingUploads } from './cloudSyncRules';
import { isICloudAvailable, listICloud } from './iCloudDrive';

/** What the Backup screen's cloud card shows about Google Drive (Android) or iCloud Drive (iPhone). */
export type CloudStatus = {
  /** The Google account on Android; null on iPhone, where it is the phone's Apple Account. */
  email: string | null;
  /** Epoch ms a file last reached the cloud; null when none has. */
  lastUploadAt: number | null;
  /** Backups not yet in the cloud: waiting on this phone, or (iPhone) copied in but not yet sent by iOS. */
  waiting: number;
  /** iPhone only: iCloud Drive is switched off on the phone, so nothing can be copied. */
  isUnavailable: boolean;
};

/**
 * The person's cloud, from the database: when a file last reached it and how many
 * are waiting. Null when it is not on. The list of files in the cloud is
 * fetched only when the person asks to restore one (`fetchLatestFromCloud`).
 */
export async function readCloudStatus(): Promise<CloudStatus | null> {
  const database = await openDatabase();
  const link = IS_IPHONE ? null : await getDriveLink(database);
  const isOn = IS_IPHONE ? await getICloudOn(database) : link !== null;
  if (!isOn) return null;

  const files = await listBackups();
  const [uploaded, lastUploadAt] = await Promise.all([listUploadedNames(database, files.map((file) => file.name)), getLastUploadAt(database)]);
  let waiting = pendingUploads(files, uploaded).length;
  let isUnavailable = false;
  if (IS_IPHONE) {
    isUnavailable = !(await isICloudAvailable());
    if (!isUnavailable) {
      const inCloud = await listICloud().catch(() => []);
      waiting += inCloud.filter((file) => uploaded.has(file.name) && !file.uploaded).length;
    }
  }
  return { email: link?.email ?? null, lastUploadAt, waiting, isUnavailable };
}
