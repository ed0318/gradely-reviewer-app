import type { SQLiteDatabase } from 'expo-sqlite';
import { resetBackupSetting } from './backupSettings';
import { clearCloudLinks } from './cloudLink';

/**
 * The phone's data as a whole: what the hand-over shows, backs up and erases.
 * One phone holds one person's topics and exams.
 */

export type LocalDataSummary = { topicCount: number; questionCount: number; examCount: number };

export async function summarizeLocalData(database: SQLiteDatabase): Promise<LocalDataSummary> {
  const row = await database.getFirstAsync<{ topic_count: number; question_count: number; exam_count: number }>(
    `SELECT (SELECT COUNT(*) FROM topics) AS topic_count,
            (SELECT COUNT(*) FROM topic_questions) AS question_count,
            (SELECT COUNT(*) FROM exams) AS exam_count`,
  );
  return { topicCount: row?.topic_count ?? 0, questionCount: row?.question_count ?? 0, examCount: row?.exam_count ?? 0 };
}

export const hasLocalData = (summary: LocalDataSummary): boolean => summary.topicCount > 0 || summary.examCount > 0;

/** Every table a backup carries, parents before children so a restore can insert in this order. */
export const BACKUP_TABLES = [
  'topics',
  'topic_section_directions',
  'topic_questions',
  'topic_question_answer_multiple',
  'topic_question_answer_true_false',
  'topic_question_answer_essay',
  'exams',
  'exam_attempts',
  'attempt_questions',
  'attempt_answers',
] as const;

export type LocalTables = Record<(typeof BACKUP_TABLES)[number], Array<Record<string, unknown>>>;

/**
 * Reads every row of every backed-up table. Used for a backup, never for a screen.
 * `onTableRead` is told how many tables are read so far, after each one; it may
 * throw to stop the read between tables.
 */
export async function readAllLocalTables(database: SQLiteDatabase, onTableRead?: (tablesRead: number, tableCount: number) => void): Promise<LocalTables> {
  const tables = {} as LocalTables;
  let tablesRead = 0;
  for (const table of BACKUP_TABLES) {
    tables[table] = await database.getAllAsync<Record<string, unknown>>(`SELECT * FROM ${table}`);
    tablesRead += 1;
    onTableRead?.(tablesRead, BACKUP_TABLES.length);
  }
  return tables;
}

/**
 * Erases the person's data from this phone: topics, exams, attempts, the
 * profile, the notifications, the cloud links and the backup schedule, and the settings back to
 * their defaults. All or nothing.
 */
export async function eraseAllLocalData(database: SQLiteDatabase): Promise<void> {
  await database.withTransactionAsync(async () => {
    // Children go with their parents through ON DELETE CASCADE.
    await database.runAsync('DELETE FROM exams');
    await database.runAsync('DELETE FROM topics');
    await database.runAsync('DELETE FROM profile');
    // The last person's notifications (sender names, exam names) must not show for the next one.
    await database.runAsync('DELETE FROM notices');
    await database.runAsync(
      `UPDATE settings SET low_points_alert_on = 1, low_points_threshold_units = 80, low_points_alerted = 0,
              balance_units_cache = NULL, balance_checked_at = NULL, sendable_units_cache = NULL,
              ad_explainer_accepted_at = NULL, notices_seen_at = 0, points_notice_after_id = NULL WHERE id = 1`,
    );
    // The next person starts with no Drive, no iCloud and the default schedule.
    await clearCloudLinks(database);
    await resetBackupSetting(database);
  });
}

/**
 * The level reset's erase (D-C3, legal 18 Dec): the study data goes, everything about the person and this
 * phone stays. All or nothing.
 *
 * Erased: every topic (template ones included) with its questions, keys and section directions, and every
 * exam with its attempts, attempt questions and answers (so the Progress tab's history and every exam
 * reminder's id go with them), and the exam reminders' notices still to come (rung ones stay as history).
 *
 * Kept: the profile and photo path, the settings row (points caches, low-points alert, notice marks), the
 * notices already rung, `drive_link`, `icloud_link`, `backup_settings` and `backup_uploads`.
 *
 * The caller does the rest outside SQLite: cancel the scheduled exam reminders, and delete the flashcard
 * marks and the study log while keeping the study settings file. Unlike `eraseAllLocalData` (the hand-over
 * and the account delete), it never touches the profile, the settings or the cloud and backup tables.
 */
export async function eraseStudyDataForLevelReset(database: SQLiteDatabase, now: number): Promise<void> {
  await database.withTransactionAsync(async () => {
    // Children go with their parents through ON DELETE CASCADE; exams first, so none is left pointing at no topic.
    await database.runAsync('DELETE FROM exams');
    await database.runAsync('DELETE FROM topics');
    // An exam reminder's notice that has not rung yet would later list a reminder for an exam that is gone.
    await database.runAsync("DELETE FROM notices WHERE kind = 'exam' AND fire_at > ?", now);
  });
}
