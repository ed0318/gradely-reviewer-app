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

/** Exam behaviour the person can switch: only the vibration on Next (Ed 18 Dec; the rest of the exam extras are built in). */
export type ExamPrefs = {
  /** A short vibration on Next question. Android only until haptics come in a store build. */
  isNextVibrationOn: boolean;
};

export type Preferences = {
  version: 1;
  inspiration: InspirationPrefs;
  exam: ExamPrefs;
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
