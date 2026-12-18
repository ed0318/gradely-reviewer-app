import { applySavedPreferences } from './preferenceQueries';
import { updatePreferences } from './preferenceFiles';
import type { InspirationPrefs, PendingLevelReset } from './preferenceTypes';

/**
 * Saving one preference. Each reads the file as it is on disk and changes only its own fields, then puts the
 * saved preferences straight into the query Settings reads (no read). A failed write is logged and the screen
 * keeps what it shows.
 */

type InspirationChoices = Pick<InspirationPrefs, 'isOn' | 'showMode'>;

async function change(what: string, update: Parameters<typeof updatePreferences>[0]): Promise<void> {
  try {
    applySavedPreferences(await updatePreferences(update));
  } catch (error) {
    console.warn(`[reviewer] ${what} not saved`, error);
  }
}

export function saveNextVibrationChoice(isNextVibrationOn: boolean): Promise<void> {
  return change('vibration choice', (current) => ({ ...current, exam: { ...current.exam, isNextVibrationOn } }));
}

export function saveNextSoundChoice(isNextSoundOn: boolean): Promise<void> {
  return change('next sound choice', (current) => ({ ...current, exam: { ...current.exam, isNextSoundOn } }));
}

export function saveInspirationChoice(choice: Partial<InspirationChoices>): Promise<void> {
  return change('daily inspiration choice', (current) => ({ ...current, inspiration: { ...current.inspiration, ...choice } }));
}

/**
 * Saves (or clears, with null) the level change in flight. Unlike the other saves it throws when the file cannot be
 * written: the level reset must know whether its mark is really on disk before it asks the server to charge.
 */
export async function saveLevelResetPending(pendingLevelReset: PendingLevelReset | null): Promise<void> {
  applySavedPreferences(await updatePreferences((current) => ({ ...current, pendingLevelReset })));
}

/** Records that the erase of the level change in flight is done, so a launch never erases twice. Does nothing when there is none. Throws like `saveLevelResetPending`. */
export async function markLevelResetErased(erasedAt: number): Promise<void> {
  applySavedPreferences(
    await updatePreferences((current) => (current.pendingLevelReset ? { ...current, pendingLevelReset: { ...current.pendingLevelReset, erasedAt } } : current)),
  );
}
