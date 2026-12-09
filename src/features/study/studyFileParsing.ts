import { isLocalDay, MAX_DAILY_GOAL, MIN_DAILY_GOAL } from './studyCalendar';
import type { DailyReminder, FlashcardDeckPrefs, LocalDay, StudyDay, StudySettings } from './studyTypes';

/**
 * Turning a study file's text into values the app can trust. A missing file,
 * unreadable JSON, an unknown version or a wrong shape gives the defaults (and
 * a warning for the last three); it never throws. A single bad field falls
 * back to its own default so one stray value does not wipe the rest.
 */

export const STUDY_FILE_VERSION = 1;
/** The newest days kept in the log; older ones are dropped when it is written. */
export const MAX_LOGGED_DAYS = 400;

export const DEFAULT_REMINDER: DailyReminder = { isOn: false, hour: 19, minute: 0, notificationId: null };
export const DEFAULT_STUDY_SETTINGS: StudySettings = { examDate: null, dailyGoal: null, isStreakShown: true, reminder: DEFAULT_REMINDER };
export const DEFAULT_DECK_PREFS: FlashcardDeckPrefs = { order: 'in_order', subset: 'all' };

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** The file's object when it is readable and of this version; null (with a warning) otherwise. */
function readEnvelope(text: string | null, fileName: string): JsonObject | null {
  if (text === null) return null;
  try {
    const parsed: unknown = JSON.parse(text);
    if (isObject(parsed) && parsed.version === STUDY_FILE_VERSION) return parsed;
    console.warn(`[reviewer] study file ${fileName} has an unknown shape or version; using defaults`);
  } catch {
    console.warn(`[reviewer] study file ${fileName} is unreadable; using defaults`);
  }
  return null;
}

function isWholeNumberInRange(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

function cleanReminder(value: unknown): DailyReminder {
  if (!isObject(value)) return DEFAULT_REMINDER;
  return {
    isOn: value.isOn === true,
    hour: isWholeNumberInRange(value.hour, 0, 23) ? value.hour : DEFAULT_REMINDER.hour,
    minute: isWholeNumberInRange(value.minute, 0, 59) ? value.minute : DEFAULT_REMINDER.minute,
    notificationId: typeof value.notificationId === 'string' && value.notificationId !== '' ? value.notificationId : null,
  };
}

/** The settings with every field forced into range. Used on read and again before a write. */
export function cleanStudySettings(value: unknown): StudySettings {
  if (!isObject(value)) return DEFAULT_STUDY_SETTINGS;
  return {
    examDate: isLocalDay(value.examDate) ? value.examDate : null,
    dailyGoal: isWholeNumberInRange(value.dailyGoal, MIN_DAILY_GOAL, MAX_DAILY_GOAL) ? value.dailyGoal : null,
    isStreakShown: value.isStreakShown !== false,
    reminder: cleanReminder(value.reminder),
  };
}

export function parseStudySettings(text: string | null): StudySettings {
  const envelope = readEnvelope(text, 'settings.json');
  return envelope ? cleanStudySettings(envelope) : DEFAULT_STUDY_SETTINGS;
}

export function serializeStudySettings(settings: StudySettings): string {
  return JSON.stringify({ version: STUDY_FILE_VERSION, ...cleanStudySettings(settings) });
}

function cleanCount(value: unknown): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0 ? value : 0;
}

/** Days with a real date and a count above zero, newest `MAX_LOGGED_DAYS` only. */
export function cleanStudyLog(value: unknown): Record<LocalDay, StudyDay> {
  const kept: Array<[LocalDay, StudyDay]> = [];
  if (isObject(value)) {
    for (const [day, entry] of Object.entries(value)) {
      if (!isLocalDay(day) || !isObject(entry)) continue;
      const cleaned: StudyDay = { examItems: cleanCount(entry.examItems), cards: cleanCount(entry.cards) };
      if (cleaned.examItems + cleaned.cards > 0) kept.push([day, cleaned]);
    }
  }
  kept.sort(([first], [second]) => (first < second ? 1 : first > second ? -1 : 0));
  return Object.fromEntries(kept.slice(0, MAX_LOGGED_DAYS));
}

export function parseStudyLog(text: string | null): Record<LocalDay, StudyDay> {
  const envelope = readEnvelope(text, 'log.json');
  return envelope ? cleanStudyLog(envelope.days) : {};
}

export function serializeStudyLog(days: Record<LocalDay, StudyDay>): string {
  return JSON.stringify({ version: STUDY_FILE_VERSION, days: cleanStudyLog(days) });
}

export type ParsedFlashcardFile = { knownIds: string[]; prefs: FlashcardDeckPrefs };

export function parseFlashcardFile(text: string | null, fileName: string): ParsedFlashcardFile {
  const envelope = readEnvelope(text, fileName);
  if (!envelope) return { knownIds: [], prefs: DEFAULT_DECK_PREFS };
  const known = Array.isArray(envelope.knownQuestionIds) ? envelope.knownQuestionIds : [];
  return {
    knownIds: [...new Set(known.filter((id): id is string => typeof id === 'string' && id !== ''))],
    prefs: {
      order: envelope.order === 'shuffled' ? 'shuffled' : 'in_order',
      subset: envelope.subset === 'still_learning' ? 'still_learning' : 'all',
    },
  };
}

export function serializeFlashcardFile(knownIds: Iterable<string>, prefs: FlashcardDeckPrefs): string {
  return JSON.stringify({ version: STUDY_FILE_VERSION, knownQuestionIds: [...new Set(knownIds)], order: prefs.order, subset: prefs.subset });
}
