import { Directory, File, Paths } from 'expo-file-system';
import { PHOTO_FOLDER } from '@/features/account/profilePhoto';
import type { BackupPayload } from './backupPayload';
import { serverNow } from '@/lib/serverClock';

/**
 * The profile photo inside a backup: the JPEG's bytes, as base64, so a restore
 * on a new or cleared phone brings the face back too. On the phone the database
 * keeps only the photo's path relative to the documents folder.
 */

/** The photo file's bytes, or null when there is no photo or its file is gone (a missing photo is not a failed backup). */
export async function readPhotoForBackup(photoPath: string | null): Promise<BackupPayload['photo']> {
  if (!photoPath) return null;
  try {
    const file = new File(Paths.document, photoPath);
    return file.exists ? { base64Jpeg: await file.base64() } : null;
  } catch (error) {
    console.warn('[reviewer] the profile photo was not read into the backup', error);
    return null;
  }
}

/** Writes a backup's photo as a new `profile/avatar-<ms>.jpg` and returns its relative path. */
export function writePhotoFromBackup(photo: NonNullable<BackupPayload['photo']>): string {
  const folder = new Directory(Paths.document, PHOTO_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  const fileName = `avatar-${serverNow()}.jpg`;
  const file = new File(folder, fileName);
  file.create({ overwrite: true });
  file.write(photo.base64Jpeg, { encoding: 'base64' });
  return `${PHOTO_FOLDER}/${fileName}`;
}
