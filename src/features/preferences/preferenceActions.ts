import { applySavedPreferences } from './preferenceQueries';
import { updatePreferences } from './preferenceFiles';
import type { GradedLevel } from '@/features/templates/gradeSubjects';
import type { BoardExam, SchoolGrade } from '@/features/templates/templateTypes';
import type { InspirationPrefs } from './preferenceTypes';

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

/** Saves the board a Board exam student studies for. Throws when the file cannot be written, so the caller can log it and keep the pick for the visit. */
export async function saveTemplateBoard(templateBoard: BoardExam): Promise<void> {
  applySavedPreferences(await updatePreferences((current) => ({ ...current, templateBoard })));
}

/**
 * Saves the grade the templates screens show for one level (null = all grades), leaving the other level's as it is. Throws when the
 * file cannot be written, so the caller can log it and keep the pick for the visit. Saves run in the preferences queue, so the last pick wins.
 */
export async function saveTemplateGrade(level: GradedLevel, grade: SchoolGrade | null): Promise<void> {
  applySavedPreferences(await updatePreferences((current) => ({ ...current, templateGrades: { ...current.templateGrades, [level]: grade } })));
}
