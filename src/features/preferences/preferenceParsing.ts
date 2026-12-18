import { EDUCATION_LEVELS, type EducationLevel } from '@/api/educationLevelTypes';
import { cleanMusicPrefs, DEFAULT_MUSIC_PREFS } from '@/features/music/musicPrefsParsing';
import { isLocalDay } from '@/features/study/studyCalendar';
import type { ExamPrefs, InspirationPrefs, InspirationShowMode, Preferences, PendingLevelReset } from './preferenceTypes';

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

export const DEFAULT_PREFERENCES: Preferences = {
  version: PREFERENCES_FILE_VERSION,
  inspiration: DEFAULT_INSPIRATION_PREFS,
  exam: DEFAULT_EXAM_PREFS,
  music: DEFAULT_MUSIC_PREFS,
  pendingLevelReset: null,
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
    // Only a plain `true` counts: a stray value must not start an erase.
    pendingLevelReset: cleanPendingLevelReset(value.pendingLevelReset),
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

function cleanPendingLevelReset(value: unknown): PendingLevelReset | null {
  if (typeof value !== 'object' || value === null) return null;
  const { accountId, level, otherText, idempotencyKey, erasedAt } = value as Record<string, unknown>;
  if (typeof accountId !== 'string' || accountId === '') return null;
  if (typeof level !== 'string' || !(EDUCATION_LEVELS as readonly string[]).includes(level)) return null;
  if (typeof idempotencyKey !== 'string' || idempotencyKey === '') return null;
  const mark = { accountId, level: level as EducationLevel, otherText: typeof otherText === 'string' ? otherText : null, idempotencyKey };
  return typeof erasedAt === 'number' && Number.isFinite(erasedAt) ? { ...mark, erasedAt } : mark;
}
