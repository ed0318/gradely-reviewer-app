import { Directory, File, Paths } from 'expo-file-system';
import { cleanPreferences, parsePreferences, serializePreferences } from './preferenceParsing';
import type { Preferences } from './preferenceTypes';

/**
 * The preferences' file I/O: one JSON file in the document folder, `preferences/settings.json`. It is removed
 * on uninstall and by the hand-over erase, and is not part of backups (as the study files are not).
 *
 * Every read and write runs through one serial queue, so a read-modify-write never loses a concurrent change
 * and a read sees every write started before it. The file is written whole to `<name>.tmp` and then moved over
 * the real one, so a crash mid-write leaves the old file in place.
 */

const PREFERENCES_FOLDER = 'preferences';
const SETTINGS_FILE = 'settings.json';

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(work: () => T | Promise<T>): Promise<T> {
  const run = queue.then(work);
  queue = run.catch(() => undefined);
  return run;
}

function openPreferencesFolder(): Directory {
  const folder = new Directory(Paths.document, PREFERENCES_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

/** The file's text, or null when it is missing or cannot be read. */
function readText(file: File): string | null {
  try {
    return file.exists ? file.textSync() : null;
  } catch (error) {
    console.warn('[reviewer] preferences file not read', error);
    return null;
  }
}

function writeWhole(file: File, text: string): void {
  const partial = new File(`${file.uri}.tmp`);
  try {
    partial.create({ overwrite: true });
    partial.write(text);
    partial.moveSync(file, { overwrite: true });
  } catch (error) {
    try {
      if (partial.exists) partial.delete();
    } catch {
      // The next write replaces it.
    }
    throw error;
  }
}

export function readPreferences(): Promise<Preferences> {
  return enqueue(() => parsePreferences(readText(new File(Paths.document, PREFERENCES_FOLDER, SETTINGS_FILE))));
}

/** Changes the preferences from what is on disk right now, so two quick changes cannot overwrite each other. */
export function updatePreferences(update: (current: Preferences) => Preferences): Promise<Preferences> {
  return enqueue(() => {
    const file = new File(openPreferencesFolder(), SETTINGS_FILE);
    const next = cleanPreferences(update(parsePreferences(readText(file))));
    writeWhole(file, serializePreferences(next));
    return next;
  });
}

/** The hand-over erase: the preferences file. Runs after anything already queued; never throws. */
export function deleteAllPreferenceFiles(): void {
  void enqueue(() => {
    const folder = new Directory(Paths.document, PREFERENCES_FOLDER);
    if (folder.exists) folder.delete();
  }).catch((error: unknown) => console.warn('[reviewer] preference files not deleted', error));
}
