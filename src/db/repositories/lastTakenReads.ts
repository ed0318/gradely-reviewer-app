import type { SQLiteDatabase } from 'expo-sqlite';

/**
 * Exam id to the finish time (epoch ms) of its newest finished attempt, for the Exams tab's Last taken order: one
 * grouped row per exam, instead of the whole "Continue reviewing" summary for every reviewed exam.
 */
export async function listLastFinishedAtByExam(database: SQLiteDatabase): Promise<Map<string, number>> {
  const rows = await database.getAllAsync<{ exam_id: string; last_finished_at: number }>(
    `SELECT a.exam_id, MAX(a.finished_at) AS last_finished_at
       FROM exam_attempts a
      WHERE a.status = 'finished'
      GROUP BY a.exam_id`,
  );
  return new Map(rows.map((row) => [row.exam_id, row.last_finished_at]));
}
