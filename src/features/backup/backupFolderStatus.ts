import type { BackupFile } from './backupFiles';
import type { CloudStatus } from './cloudStatus';
import { pendingUploads } from './cloudSyncRules';
import type { ICloudFile } from './iCloudDrive';

/**
 * The Backup screen's cloud card worked out from one listing of the phone's backups folder, so the card and the
 * files list can share a single `listBackups()` per return instead of each listing the folder. Pure: the caller
 * lists the folder once and reads the cloud facts (database and iCloud), and this only counts.
 */

/** What the cloud card needs besides the folder listing. `isOn: false` is a cloud that is not connected or switched off. */
export type CloudFacts =
  | { isOn: false }
  | {
      isOn: true;
      /** The Google account on Android; null on iPhone. */
      email: string | null;
      /** Which of the listed files' names were sent to the cloud (`listUploadedNames` over the listing). */
      uploadedNames: ReadonlySet<string>;
      lastUploadAt: number | null;
      /** iPhone only: iCloud Drive is off on the phone. Always false on Android. */
      isUnavailable: boolean;
      /** iPhone only: the files in the iCloud folder (empty on Android, when iCloud is unavailable, or when listing it failed). */
      iCloudFiles: ReadonlyArray<Pick<ICloudFile, 'name' | 'uploaded'>>;
    };

/** The names to look up in `backup_uploads`: every listed file, as `readCloudStatus` does today. */
export function listBackupFileNames(files: readonly BackupFile[]): string[] {
  return files.map((file) => file.name);
}

/**
 * The card's status: null when the cloud is not on; otherwise how many of the person's own backups are waiting
 * (not yet sent from this phone, plus on iPhone those copied into iCloud that iOS has not sent yet).
 */
export function buildCloudStatus(files: readonly BackupFile[], facts: CloudFacts): CloudStatus | null {
  if (!facts.isOn) return null;
  const waitingOnPhone = pendingUploads(files, facts.uploadedNames).length;
  const waitingInICloud = facts.isUnavailable ? 0 : facts.iCloudFiles.filter((file) => facts.uploadedNames.has(file.name) && !file.uploaded).length;
  return { email: facts.email, lastUploadAt: facts.lastUploadAt, waiting: waitingOnPhone + waitingInICloud, isUnavailable: facts.isUnavailable };
}
