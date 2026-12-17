import { Directory, File, Paths } from 'expo-file-system';
import { announceStudyChanged } from './studyChangeSignal';
import {
  cleanStudySettings,
  parseFlashcardFile,
  parseStudyLog,
  parseStudySettings,
  serializeFlashcardFile,
  serializeStudyLog,
  serializeStudySettings,
} from './studyFileParsing';
import type { FlashcardDeckPrefs, FlashcardState, LocalDay, StudyDay, StudySettings } from './studyTypes';

/**
 * All the study state's file I/O: JSON files in the document folder (removed
 * on uninstall and by the hand-over erase, not part of backups).
 *
 *   study/settings.json            exam date, daily goal, streak switch, reminder
 *   study/log.json                 per-day counts for today's total and the streak
 *   study/flashcards/<topic>.json  known cards and the deck choices of one topic
 *
 * Every read and write runs through one serial queue, so a read-modify-write
 * never loses a concurrent change and a read sees every write started before
 * it. A file is written whole to `<name>.tmp` and then moved over the real
 * one, so a crash mid-write leaves the old file in place.
 */

const STUDY_FOLDER = 'study';
const FLASHCARD_FOLDER = 'flashcards';
const SETTINGS_FILE = 'settings.json';
const LOG_FILE = 'log.json';
/** Topic ids are UUIDs; anything else is refused so an id can never point outside the folder. */
const SAFE_TOPIC_ID = /^[A-Za-z0-9_-]{1,64}$/;

let queue: Promise<unknown> = Promise.resolve();

function enqueue<T>(work: () => T | Promise<T>): Promise<T> {
  const run = queue.then(work);
  queue = run.catch(() => undefined);
  return run;
}

function openStudyFolder(): Directory {
  const folder = new Directory(Paths.document, STUDY_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

function openFlashcardFolder(): Directory {
  const folder = new Directory(Paths.document, STUDY_FOLDER, FLASHCARD_FOLDER);
  if (!folder.exists) folder.create({ intermediates: true });
  return folder;
}

function findFlashcardFile(topicId: string): File | null {
  if (SAFE_TOPIC_ID.test(topicId)) return new File(Paths.document, STUDY_FOLDER, FLASHCARD_FOLDER, `${topicId}.json`);
  console.warn('[reviewer] flashcard file refused for an unexpected topic id');
  return null;
}

/** The file's text, or null when it is missing or cannot be read. */
function readText(file: File): string | null {
  try {
    return file.exists ? file.textSync() : null;
  } catch (error) {
    console.warn('[reviewer] study file not read', error);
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

const settingsFile = (): File => new File(openStudyFolder(), SETTINGS_FILE);
const logFile = (): File => new File(openStudyFolder(), LOG_FILE);

export function readStudySettings(): Promise<StudySettings> {
  return enqueue(() => parseStudySettings(readText(new File(Paths.document, STUDY_FOLDER, SETTINGS_FILE))));
}

/**
 * Changes the settings from what is on disk right now, so two quick changes cannot overwrite each other.
 * Announces the change, unless the caller says (`announce: false`) it puts the saved value into the study queries itself.
 */
export function updateStudySettings(update: (current: StudySettings) => StudySettings, options: { announce?: boolean } = {}): Promise<StudySettings> {
  return enqueue(() => {
    const file = settingsFile();
    const next = cleanStudySettings(update(parseStudySettings(readText(file))));
    writeWhole(file, serializeStudySettings(next));
    if (options.announce !== false) announceStudyChanged();
    return next;
  });
}

export async function saveStudySettings(next: StudySettings): Promise<void> {
  await updateStudySettings(() => next);
}

export function readStudyLog(): Promise<Record<LocalDay, StudyDay>> {
  return enqueue(() => parseStudyLog(readText(new File(Paths.document, STUDY_FOLDER, LOG_FILE))));
}

/**
 * Adds to one day's count. Never rejects: the count is a nicety, and a full
 * disk must not stop an exam finishing or a card being marked.
 */
export async function recordStudyActivity(activity: { day: LocalDay; examItems?: number; cards?: number }): Promise<void> {
  try {
    await enqueue(() => {
      const file = logFile();
      const days = parseStudyLog(readText(file));
      const today = days[activity.day] ?? { examItems: 0, cards: 0 };
      const examItems = Math.max(0, Math.trunc(activity.examItems ?? 0));
      const cards = Math.max(0, Math.trunc(activity.cards ?? 0));
      if (examItems + cards === 0) return;
      days[activity.day] = { examItems: today.examItems + examItems, cards: today.cards + cards };
      writeWhole(file, serializeStudyLog(days));
      announceStudyChanged();
    });
  } catch (error) {
    console.warn('[reviewer] study activity not recorded', error);
  }
}

export function readFlashcardState(topicId: string): Promise<FlashcardState> {
  return enqueue(() => {
    const file = findFlashcardFile(topicId);
    const parsed = parseFlashcardFile(file ? readText(file) : null, `${topicId}.json`);
    return { knownIds: new Set(parsed.knownIds), prefs: parsed.prefs };
  });
}

function changeFlashcardFile(topicId: string, change: (state: FlashcardState) => FlashcardState): Promise<void> {
  return enqueue(() => {
    const file = findFlashcardFile(topicId);
    if (!file) return;
    openFlashcardFolder();
    const parsed = parseFlashcardFile(readText(file), file.name);
    const next = change({ knownIds: new Set(parsed.knownIds), prefs: parsed.prefs });
    writeWhole(file, serializeFlashcardFile(next.knownIds, next.prefs));
    announceStudyChanged();
  });
}

export function saveFlashcardMark(topicId: string, questionId: string, isKnown: boolean): Promise<void> {
  return changeFlashcardFile(topicId, (state) => {
    const knownIds = new Set(state.knownIds);
    if (isKnown) knownIds.add(questionId);
    else knownIds.delete(questionId);
    return { ...state, knownIds };
  });
}

export function saveFlashcardPrefs(topicId: string, prefs: FlashcardDeckPrefs): Promise<void> {
  return changeFlashcardFile(topicId, (state) => ({ ...state, prefs }));
}

/** Forgets every mark of the topic and keeps the student's order and subset choice. */
export function clearFlashcardMarks(topicId: string): Promise<void> {
  return changeFlashcardFile(topicId, (state) => ({ ...state, knownIds: new Set<string>() }));
}

/** The topic is gone, so are its marks. Runs after anything already queued; never throws. */
export function deleteFlashcardFile(topicId: string): void {
  void enqueue(() => {
    const file = findFlashcardFile(topicId);
    if (file?.exists) file.delete();
  }).catch((error: unknown) => console.warn('[reviewer] flashcard marks not deleted', error));
}

/**
 * The level reset's erase: every topic's flashcard marks and the log of what was studied (the streak and today's
 * count), while `study/settings.json` (exam date, daily goal, streak switch, study reminder) stays. Unlike the
 * hand-over erase this one is waited for, and it rejects when a file cannot be removed: the reset's flag is cleared
 * only once this has gone through, so a failure is tried again at the next open.
 */
export function deleteStudyProgressFiles(): Promise<void> {
  return enqueue(() => {
    const marks = new Directory(Paths.document, STUDY_FOLDER, FLASHCARD_FOLDER);
    if (marks.exists) marks.delete();
    const log = new File(Paths.document, STUDY_FOLDER, LOG_FILE);
    if (log.exists) log.delete();
    announceStudyChanged();
  });
}

/** The hand-over erase: settings, log and every topic's marks. Runs after anything already queued; never throws. */
export function deleteAllStudyFiles(): void {
  void enqueue(() => {
    const folder = new Directory(Paths.document, STUDY_FOLDER);
    if (folder.exists) folder.delete();
    announceStudyChanged();
  }).catch((error: unknown) => console.warn('[reviewer] study files not deleted', error));
}
