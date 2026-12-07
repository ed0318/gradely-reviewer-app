import type { BackupFile } from './backupFiles';

/** How many of the person's own backups stay on the phone. Older ones are deleted after each new backup. */
export const PHONE_KEEP = 3;

/** A backup in the cloud: a Drive file, or a file in the iCloud Drive folder (whose id is its name). */
export type CloudFile = { id: string; name: string; createdTime: string; size?: number };

/**
 * The phone's backups beyond the newest `keep` of the signed-in person's own,
 * to delete. Another account's files (a shared phone, a hand-over) and files
 * whose header could not be read are not theirs to remove.
 */
export function toPruneOnPhone(files: readonly BackupFile[], keep: number = PHONE_KEEP): BackupFile[] {
  return files
    .filter((file) => file.isMine && file.createdAt)
    .sort((left, right) => (right.createdAt ?? '').localeCompare(left.createdAt ?? ''))
    .slice(keep);
}

/**
 * The files to upload, oldest first so the cloud's order matches the phone's.
 * Only the signed-in person's own: a file left by another account is never sent
 * to this Drive. Nothing sent is ever removed from the cloud.
 */
export function pendingUploads(files: readonly BackupFile[], uploaded: ReadonlySet<string>): BackupFile[] {
  return files
    .filter((file) => file.isMine && file.createdAt && !uploaded.has(file.name))
    .sort((left, right) => (left.createdAt ?? '').localeCompare(right.createdAt ?? ''));
}
