import type { GradedLevel } from '@/features/templates/gradeSubjects';
import type { BoardExam, SchoolGrade } from '@/features/templates/templateTypes';
import type { LocalDay } from '@/features/study/studyTypes';


/** How often the card shows: at every open of the app, or only at the first open of each Manila day. The quote is the same all day either way. */
export type InspirationShowMode = 'every_open' | 'once_a_day';

/** Daily inspiration: whether to show the day's quote, and the bookkeeping that keeps it from repeating. */
export type InspirationPrefs = {
  isOn: boolean;
  showMode: InspirationShowMode;
  /** The Manila day (server clock) the card last showed: the once-a-day choice shows at the first open of a Manila day only. */
  lastShownDay: LocalDay | null;
  /** When the current quote (the first of `recentIds`) was first shown, epoch ms on the server clock. It stays the quote for 12 hours; null (or odd) means there is no current quote. */
  quoteShownAt: number | null;
  /** Ids of the quotes shown in the current cycle (every quote once), newest first. */
  recentIds: string[];
};

/** Exam behaviour the person can switch: the feel of Next (Ed 18 Dec; the rest of the exam extras are built in). */
export type ExamPrefs = {
  /** A light haptic tap on Next question (iPhone and Android). */
  isNextVibrationOn: boolean;
  /** A soft tick on Next question. Off until the person turns it on: people review in quiet rooms. */
  isNextSoundOn: boolean;
};

export type RepeatMode = 'off' | 'all' | 'one';

/** A track the person added: a song copied from the phone, or a link to an audio file. Never uploaded. */
export type MusicTrack = {
  /** A random UUID. */
  id: string;
  kind: 'file' | 'link';
  /** The file name without its extension, or the link's last path part. At most 120 characters. */
  title: string;
  /** `music/<id>.<ext>`, relative to the document folder (the absolute path changes when iOS moves the container), or an https URL. */
  source: string;
  isOn: boolean;
  /** Epoch ms. */
  addedAt: number;
  /** Length in ms, measured on the phone when known. A song is measured when added; a link when it first loads. Left out until then. */
  durationMs?: number;
};

/** Music during exams: the switch, the person's tracks and how they play. */
export type MusicPrefs = {
  isOn: boolean;
  /** The person's tracks, newest last: at most 30 files and 100 entries in all. */
  tracks: MusicTrack[];
  /** The built-in tracks are always listed; the ones named here are turned off. */
  disabledBuiltinIds: string[];
  isShuffleOn: boolean;
  repeat: RepeatMode;
  /**
   * The person has changed a music setting themselves (the switch, a track, a song, shuffle or repeat). Until then the
   * music is the app's default, and the exam music obeys the phone's silent switch. Saved preferences from before this
   * flag existed count as chosen.
   */
  hasChosenMusic: boolean;
};

export type Preferences = {
  version: 1;
  inspiration: InspirationPrefs;
  exam: ExamPrefs;
  music: MusicPrefs;
  /**
   * The board whose question templates the subjects screen lists for a Board exam student. Always one of the four: LET until another is
   * picked. On the phone only: it picks which bundled questions are shown, so nothing is charged, erased or sent. Not in backups.
   */
  templateBoard: BoardExam;
  /**
   * The grade the templates screens show, per school level: null = all grades (the default). On the phone only: it picks which
   * bundled sets are shown; nothing is charged, erased or sent. Not in backups; the hand-over erase removes it with the file.
   */
  templateGrades: Record<GradedLevel, SchoolGrade | null>;
};
