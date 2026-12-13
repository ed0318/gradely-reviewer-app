import { updateQueryData } from '@/lib/query/queryInvalidation';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import type { FailureKind } from '@/lib/query/queryTypes';
import { computeStreak, countQuestionsOn, toManilaDay } from './studyCalendar';
import { DEFAULT_STUDY_SETTINGS } from './studyFileParsing';
import { readStudyLog, readStudySettings } from './studyFiles';
import type { LocalDay, StudySettings } from './studyTypes';
import { serverNow } from '@/lib/serverClock';

/** Home's study numbers. Read again on every return to Home (they depend on the clock) and on every return to the front. */
export const STUDY_TODAY_KEY: QueryKey = [QUERY_ROOTS.study, 'today'];
/** The saved Study goals for Settings. */
export const STUDY_SETTINGS_KEY: QueryKey = [QUERY_ROOTS.study, 'settings'];

export type StudyTodayRead = { status: 'ready'; settings: StudySettings; today: LocalDay; count: number; streak: number };
export type StudySettingsRead = { status: 'ready'; settings: StudySettings; today: LocalDay };

/** A read that fails gives the defaults: no card on Home, never an error, never a blank group in Settings. */
export async function readStudyToday(): Promise<StudyTodayRead> {
  try {
    const [settings, days] = await Promise.all([readStudySettings(), readStudyLog()]);
    const today = toManilaDay(serverNow());
    return { status: 'ready', settings, today, count: countQuestionsOn(days, today), streak: computeStreak(days, today) };
  } catch (error) {
    console.warn('[reviewer] study numbers not read', error);
    return { status: 'ready', settings: DEFAULT_STUDY_SETTINGS, today: toManilaDay(serverNow()), count: 0, streak: 0 };
  }
}

export async function readStudySettingsView(): Promise<StudySettingsRead> {
  const settings = await readStudySettings().catch((error: unknown) => {
    console.warn('[reviewer] study settings not read', error);
    return DEFAULT_STUDY_SETTINGS;
  });
  return { status: 'ready', settings, today: toManilaDay(serverNow()) };
}

/** Thrown instead of reading while the app is in the background: the layer treats it as cancelled and keeps what is held. */
class StudyReadSkipped extends Error {}

export const classifyStudyRead = (error: unknown): FailureKind => (error instanceof StudyReadSkipped ? 'cancelled' : 'error');

/** Runs `read` only while the app is in front; returning to the front marks the query stale, so it reads then. */
export async function readWhenAppActive<T>(isAppActive: boolean, read: () => Promise<T>): Promise<T> {
  if (!isAppActive) throw new StudyReadSkipped();
  return read();
}

/** A saved Study goals value goes straight into both queries that show it: no read. */
export function applySavedStudySettings(saved: StudySettings): void {
  updateQueryData<StudySettingsRead>(STUDY_SETTINGS_KEY, (held) => ({ ...held, settings: saved }));
  updateQueryData<StudyTodayRead>(STUDY_TODAY_KEY, (held) => ({ ...held, settings: saved }));
}
