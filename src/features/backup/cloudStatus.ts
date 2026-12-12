import { openDatabase } from '@/db/client';
import { getDriveLink, getICloudOn, getLastUploadAt, listUploadedNames } from '@/db/repositories/cloudLink';
import type { BackupFile } from './backupFiles';
import { buildCloudStatus, listBackupFileNames, type CloudFacts } from './backupFolderStatus';
import { IS_IPHONE } from './cloudPlatform';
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

/** Whether the cloud is on: Google Drive linked (Android) or iCloud switched on in the app (iPhone). The database alone, so it answers with no folder listing and no network. */
export async function readIsCloudOn(): Promise<boolean> {
  const database = await openDatabase();
  return IS_IPHONE ? getICloudOn(database) : (await getDriveLink(database)) !== null;
}

/**
 * What the cloud card needs besides the folder listing: whether the cloud is on, and from the database (and, on
 * iPhone, iCloud) which of `files` were sent, when one last was, and the iCloud folder's files. The caller lists the
 * folder once and shares it with the files list.
 */
export async function readCloudFacts(files: readonly BackupFile[]): Promise<CloudFacts> {
  const database = await openDatabase();
  const link = IS_IPHONE ? null : await getDriveLink(database);
  const isOn = IS_IPHONE ? await getICloudOn(database) : link !== null;
  if (!isOn) return { isOn: false };

  const [uploadedNames, lastUploadAt] = await Promise.all([listUploadedNames(database, listBackupFileNames(files)), getLastUploadAt(database)]);
  const isUnavailable = IS_IPHONE ? !(await isICloudAvailable()) : false;
  const iCloudFiles = IS_IPHONE && !isUnavailable ? await listICloud().catch(() => []) : [];
  return { isOn: true, email: link?.email ?? null, uploadedNames, lastUploadAt, isUnavailable, iCloudFiles };
}

/**
 * The person's cloud: when a file last reached it and how many are waiting. Null when it is not on. `files` is the
 * phone's backups folder, listed by the caller. The list of files in the cloud is fetched only when the person asks
 * to restore one (`fetchLatestFromCloud`).
 */
export async function readCloudStatus(files: readonly BackupFile[]): Promise<CloudStatus | null> {
  return buildCloudStatus(files, await readCloudFacts(files));
}
