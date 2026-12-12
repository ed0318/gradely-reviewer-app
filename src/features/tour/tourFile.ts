import { File, Paths } from 'expo-file-system';
import type { SavedTour } from './machine';

/**
 * The tour's one small file on this phone: `{ "auto": boolean, "step": number, "length": number, "welcomed"?: true }` in the
 * document folder. Phone-only like gradely-app's: not in a backup, not on the account, and
 * removed with the app. A missing, unreadable or malformed file reads as "never decided".
 *
 * Every read and write runs one after another, so the file is never read half-written
 * and the last change always wins.
 */
const TOUR_FILE = 'tour.json';

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(work: () => T): Promise<T> {
  const run = queue.then(work);
  queue = run.catch(() => undefined);
  return run;
}

const tourFile = () => new File(Paths.document, TOUR_FILE);

export function parseSavedTour(text: string | null): SavedTour | null {
  if (text === null) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (typeof parsed !== 'object' || parsed === null) return null;
    const { auto, step, length, welcomed } = parsed as Record<string, unknown>;
    if (typeof auto !== 'boolean' || typeof step !== 'number' || !Number.isFinite(step)) return null;
    // `length` is how many steps the tour had when this was saved. A file from the 8-step tour has none.
    const saved: SavedTour = typeof length === 'number' && Number.isFinite(length) ? { auto, step, length } : { auto, step };
    return welcomed === true ? { ...saved, welcomed } : saved;
  } catch {
    return null;
  }
}

/** What the file says, or null when this phone never decided. Never rejects. */
export function readSavedTour(): Promise<SavedTour | null> {
  return enqueue(() => {
    try {
      const file = tourFile();
      return parseSavedTour(file.exists ? file.textSync() : null);
    } catch (error) {
      console.warn('[reviewer] tour file not read', error);
      return null;
    }
  });
}

/** Keeps the decision. Never rejects: the tour is a nicety and must not break a screen. */
export function writeSavedTour(saved: SavedTour): Promise<void> {
  return enqueue(() => {
    try {
      const file = tourFile();
      file.create({ overwrite: true });
      file.write(JSON.stringify(saved));
    } catch (error) {
      console.warn('[reviewer] tour file not saved', error);
    }
  });
}

/** Back to "never decided". Never rejects. */
export function deleteSavedTour(): Promise<void> {
  return enqueue(() => {
    try {
      const file = tourFile();
      if (file.exists) file.delete();
    } catch (error) {
      console.warn('[reviewer] tour file not deleted', error);
    }
  });
}
