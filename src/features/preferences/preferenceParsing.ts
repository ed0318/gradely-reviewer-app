import { cleanMusicPrefs, DEFAULT_MUSIC_PREFS } from '@/features/music/musicPrefsParsing';
import { isLocalDay } from '@/features/study/studyCalendar';
import { isSchoolGrade } from '@/features/templates/gradeRanges';
import { LEVEL_GRADES, type GradedLevel } from '@/features/templates/gradeSubjects';
import { BOARD_EXAMS } from '@/features/templates/levelSubjects';
import type { BoardExam, SchoolGrade } from '@/features/templates/templateTypes';
import type { ExamPrefs, InspirationPrefs, InspirationShowMode, Preferences } from './preferenceTypes';

/**
 * Turning the preferences file's text into values the app can trust. A missing file, unreadable JSON, an
 * unknown version or a wrong shape gives the defaults (and a warning for the last three); it never throws.
 * A single bad field falls back to its own default, so one stray value does not wipe the rest. Keys a file may
 * still hold from earlier designs (in the `exam` group: ask before points, checking moment, confetti, pass mark)
 * are not read, and are dropped at the next write; the group's `isNextVibrationOn` and `isNextSoundOn` are kept.
 */

export const PREFERENCES_FILE_VERSION = 1;
/** The most shown quotes remembered: far above the bundled quotes (one cycle), so only a corrupt file reaches it. */
export const MAX_RECENT_INSPIRATIONS = 500;

export const DEFAULT_INSPIRATION_PREFS: InspirationPrefs = {
  isOn: true,
  showMode: 'every_open',
  lastShownDay: null,
  quoteShownAt: null,
  recentIds: [],
};

export const DEFAULT_EXAM_PREFS: ExamPrefs = { isNextVibrationOn: true, isNextSoundOn: false };

/** The board a Board exam student sees first. */
const DEFAULT_TEMPLATE_BOARD: BoardExam = 'let';

/** Every level shows all grades until the person picks one. */
const DEFAULT_TEMPLATE_GRADES: Record<GradedLevel, SchoolGrade | null> = { elementary: null, high_school: null };

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_FILE_VERSION,
  inspiration: DEFAULT_INSPIRATION_PREFS,
  exam: DEFAULT_EXAM_PREFS,
  music: DEFAULT_MUSIC_PREFS,
  templateBoard: DEFAULT_TEMPLATE_BOARD,
  templateGrades: DEFAULT_TEMPLATE_GRADES,
};

type JsonObject = Record<string, unknown>;

function isObject(value: unknown): value is JsonObject {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** A switch is on unless the file says it is off: a missing or odd value keeps the default of on. */
function cleanSwitch(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

const SHOW_MODES: readonly InspirationShowMode[] = ['every_open', 'once_a_day'];

/** Keys an older file may still hold (`content`, `verseLanguage`, `frequency`, `lastShownAt`, from earlier designs) are simply not read. A missing or odd `showMode` is every open. */
export function cleanInspirationPrefs(value: unknown): InspirationPrefs {
  if (!isObject(value)) return DEFAULT_INSPIRATION_PREFS;
  const defaults = DEFAULT_INSPIRATION_PREFS;
  const recent = Array.isArray(value.recentIds) ? value.recentIds : [];
  return {
    isOn: cleanSwitch(value.isOn, defaults.isOn),
    showMode: SHOW_MODES.find((mode) => mode === value.showMode) ?? defaults.showMode,
    lastShownDay: isLocalDay(value.lastShownDay) ? value.lastShownDay : null,
    // Only a real moment counts. A file from before the 12-hour rule has none, so it has no current quote.
    quoteShownAt: typeof value.quoteShownAt === 'number' && Number.isFinite(value.quoteShownAt) && value.quoteShownAt > 0 ? Math.floor(value.quoteShownAt) : null,
    recentIds: [...new Set(recent.filter((id): id is string => typeof id === 'string' && id !== ''))].slice(0, MAX_RECENT_INSPIRATIONS),
  };
}

export function cleanExamPrefs(value: unknown): ExamPrefs {
  if (!isObject(value)) return DEFAULT_EXAM_PREFS;
  return {
    isNextVibrationOn: cleanSwitch(value.isNextVibrationOn, DEFAULT_EXAM_PREFS.isNextVibrationOn),
    isNextSoundOn: cleanSwitch(value.isNextSoundOn, DEFAULT_EXAM_PREFS.isNextSoundOn),
  };
}

/** The preferences with every field forced into range. Used on read and again before a write. */
export function cleanPreferences(value: unknown): Preferences {
  if (!isObject(value)) return DEFAULT_PREFERENCES;
  return {
    version: PREFERENCES_FILE_VERSION,
    inspiration: cleanInspirationPrefs(value.inspiration),
    exam: cleanExamPrefs(value.exam),
    music: cleanMusicPrefs(value.music),
    templateBoard: cleanTemplateBoard(value.templateBoard),
    templateGrades: cleanTemplateGrades(value.templateGrades),
  };
}

export function parsePreferences(text: string | null): Preferences {
  if (text === null) return DEFAULT_PREFERENCES;
  try {
    const parsed: unknown = JSON.parse(text);
    if (isObject(parsed) && parsed.version === PREFERENCES_FILE_VERSION) return cleanPreferences(parsed);
    console.warn('[reviewer] preferences file has an unknown shape or version; using defaults');
  } catch {
    console.warn('[reviewer] preferences file is unreadable; using defaults');
  }
  return DEFAULT_PREFERENCES;
}

export function serializePreferences(preferences: Preferences): string {
  return JSON.stringify(cleanPreferences(preferences));
}

/** One of the four boards; any other value reads as LET. */
function cleanTemplateBoard(value: unknown): BoardExam {
  return BOARD_EXAMS.find((exam) => exam.key === value)?.key ?? DEFAULT_TEMPLATE_BOARD;
}

/** A level keeps its grade only when it is one of that level's own grades (a High School grade under `elementary` reads as All). */
function cleanLevelGrade(value: unknown, level: GradedLevel): SchoolGrade | null {
  return isSchoolGrade(value) && LEVEL_GRADES[level].includes(value) ? value : null;
}

/** Each level on its own: a bad value for one level leaves the other as it is. A missing or odd object is All for both. */
export function cleanTemplateGrades(value: unknown): Record<GradedLevel, SchoolGrade | null> {
  if (!isObject(value)) return DEFAULT_TEMPLATE_GRADES;
  return { elementary: cleanLevelGrade(value.elementary, 'elementary'), high_school: cleanLevelGrade(value.high_school, 'high_school') };
}
