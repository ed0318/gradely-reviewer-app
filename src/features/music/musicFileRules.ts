import { MAX_MUSIC_FILE_BYTES, MAX_MUSIC_FILES, MAX_MUSIC_TITLE_LENGTH, MAX_MUSIC_TRACKS } from './musicLimits';

export type MusicFileCheck = { ok: true } | { ok: false; reason: 'too_big' | 'too_many' | 'list_full' };

/** Whether one more song from the phone may join a list that already holds `fileCount` songs and `trackCount` entries in all. */
export function checkMusicFileCaps(file: { sizeBytes: number }, counts: { fileCount: number; trackCount: number }): MusicFileCheck {
  if (counts.fileCount >= MAX_MUSIC_FILES) return { ok: false, reason: 'too_many' };
  if (counts.trackCount >= MAX_MUSIC_TRACKS) return { ok: false, reason: 'list_full' };
  if (file.sizeBytes > MAX_MUSIC_FILE_BYTES) return { ok: false, reason: 'too_big' };
  return { ok: true };
}

/** The extension a copied song keeps (lower case, letters and digits, up to 5), so the player can tell its format. M4A when the name has none. */
export function pickMusicExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const extension = dot > 0 ? fileName.slice(dot + 1).toLowerCase() : '';
  return /^[a-z0-9]{1,5}$/.test(extension) ? extension : 'm4a';
}

/** A track title from a file name: the name without its extension, trimmed and cut to 120 characters. */
export function titleFromMusicFileName(fileName: string): string {
  const dot = fileName.lastIndexOf('.');
  const name = (dot > 0 ? fileName.slice(0, dot) : fileName).trim();
  return (name === '' ? 'Untitled' : name).slice(0, MAX_MUSIC_TITLE_LENGTH);
}
