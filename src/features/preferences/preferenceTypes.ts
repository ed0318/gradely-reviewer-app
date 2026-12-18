import type { EducationLevel } from '@/api/educationLevelTypes';
import type { LocalDay } from '@/features/study/studyTypes';


/** Daily inspiration: whether to show the day's quote, and the bookkeeping that keeps it from repeating. */
export type InspirationPrefs = {
  isOn: boolean;
  /** The Manila day (server clock) of the last quote shown: the card shows once a day, and that day's quote is the first of `recentIds`. */
  lastShownDay: LocalDay | null;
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
};

export type Preferences = {
  version: 1;
  inspiration: InspirationPrefs;
  exam: ExamPrefs;
  music: MusicPrefs;
  /** A paid level change sent or about to be sent, until its erase is finished. A launch that finds it asks the server what happened; it never sends the change again. */
  pendingLevelReset: PendingLevelReset | null;
};

/** What is needed to finish a level change the app was closed in the middle of. */
export type PendingLevelReset = {
  /** The account that asked for the change. Another account signed in at the next open clears the mark without sending or erasing. */
  accountId: string;
  level: EducationLevel;
  otherText: string | null;
  idempotencyKey: string;
  /** When the study data finished being erased (server clock, ms). A launch that finds it set only clears the mark: it never erases twice. */
  erasedAt?: number;
};
