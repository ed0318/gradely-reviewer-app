import { updateStudySettings } from './studyFiles';
import type { LocalDay, StudySettings } from './studyTypes';

/**
 * Saving one Study goals value. Each reads the file as it is on disk and
 * changes only its own field, then announces the change so Home and Settings
 * update in place. A value saves or clears (null); nothing is required. A
 * failed write is logged and the screens keep what they show.
 */

async function change(what: string, update: (current: StudySettings) => StudySettings): Promise<void> {
  try {
    await updateStudySettings(update);
  } catch (error) {
    console.warn(`[reviewer] study ${what} not saved`, error);
  }
}

export function saveExamDate(examDate: LocalDay | null): Promise<void> {
  return change('exam date', (current) => ({ ...current, examDate }));
}

export function saveDailyGoal(dailyGoal: number | null): Promise<void> {
  return change('daily goal', (current) => ({ ...current, dailyGoal }));
}

export function saveStreakShown(isStreakShown: boolean): Promise<void> {
  return change('streak switch', (current) => ({ ...current, isStreakShown }));
}
