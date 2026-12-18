import { Directory, File, Paths } from 'expo-file-system';
import { MUSIC_FOLDER } from './musicLimits';

/**
 * The songs copied from the phone live in `Documents/music/<id>.<ext>`: removed on uninstall and by the hand-over
 * erase, and not part of backups (like the study files). The preferences keep each song's path relative to the
 * document folder, because the absolute path changes when iOS moves the app's container.
 */

/** The song's file URI for the player. */
export function resolveMusicFileUri(source: string): string {
  return new File(Paths.document, source).uri;
}

/** The size in bytes of a file the picker left in the cache, or null when it cannot be read. */
export function readCachedFileSize(uri: string): number | null {
  try {
    const file = new File(uri);
    return file.exists ? file.size : null;
  } catch {
    return null;
  }
}

/** "4.2 MB" for a copied song, or undefined when its file cannot be read. */
export function readMusicFileSizeText(source: string): string | undefined {
  try {
    const file = new File(Paths.document, source);
    if (!file.exists) return undefined;
    const bytes = file.size;
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  } catch {
    return undefined;
  }
}

/**
 * Moves a picked file out of the cache into the music folder under its new name, and returns its relative path.
 * Throws when it cannot (a full disk, say), after removing the cached copy and anything half-made.
 */
export function storeMusicFile(cachedUri: string, id: string, extension: string): string {
  const source = `${MUSIC_FOLDER}/${id}.${extension}`;
  const cached = new File(cachedUri);
  try {
    const folder = new Directory(Paths.document, MUSIC_FOLDER);
    if (!folder.exists) folder.create({ intermediates: true });
    cached.moveSync(new File(Paths.document, source));
    return source;
  } catch (error) {
    discardFile(cached);
    discardFile(new File(Paths.document, source));
    throw error;
  }
}

function discardFile(file: File): void {
  try {
    if (file.exists) file.delete();
  } catch {
    // Nothing more to do: a stray cached file is cleared by the system.
  }
}

/** Deletes a file the picker left in the cache. Never throws. */
export function discardCachedFile(uri: string): void {
  discardFile(new File(uri));
}

/** Removes one song's file. Never throws: a file already gone is the same as removed. */
export function deleteMusicFile(source: string): void {
  try {
    discardFile(new File(Paths.document, source));
  } catch (error) {
    console.warn('[reviewer] music file not deleted', error);
  }
}

/** The hand-over erase: every copied song. Never throws. */
export function deleteAllMusicFiles(): void {
  try {
    const folder = new Directory(Paths.document, MUSIC_FOLDER);
    if (folder.exists) folder.delete();
  } catch (error) {
    console.warn('[reviewer] music files not deleted', error);
  }
}
