import type { SQLiteDatabase } from 'expo-sqlite';
import { QUESTION_TYPES, type QuestionType } from '../records';

/** Everything the Data summary screen shows, counted by the database. Read only: nothing here writes. */
export type DataSummaryRead = {
  topicCount: number;
  questionCount: number;
  questionsByType: Record<QuestionType, number>;
  examCount: number;
  finishedAttemptCount: number;
  inProgressAttemptCount: number;
  /** The database file as SQLite counts it: pages in use times page size (the write-ahead log is not in it). */
  databaseBytes: number;
};

type TotalsRow = { topic_count: number; exam_count: number; finished_count: number; in_progress_count: number };

/** Three statements: the plain counts, the questions per type, and the file size. Every one counts, none lists rows. */
export async function readDataSummary(database: SQLiteDatabase): Promise<DataSummaryRead> {
  const totals = await database.getFirstAsync<TotalsRow>(
    `SELECT (SELECT COUNT(*) FROM topics) AS topic_count,
            (SELECT COUNT(*) FROM exams) AS exam_count,
            (SELECT COUNT(*) FROM exam_attempts WHERE status = 'finished') AS finished_count,
            (SELECT COUNT(*) FROM exam_attempts WHERE status = 'in_progress') AS in_progress_count`,
  );
  const typeRows = await database.getAllAsync<{ type: QuestionType; total: number }>('SELECT type, COUNT(*) AS total FROM topic_questions GROUP BY type');
  const pageCount = await database.getFirstAsync<{ page_count: number }>('PRAGMA page_count');
  const pageSize = await database.getFirstAsync<{ page_size: number }>('PRAGMA page_size');

  const questionsByType = Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0])) as Record<QuestionType, number>;
  for (const row of typeRows) questionsByType[row.type] = row.total;

  return {
    topicCount: totals?.topic_count ?? 0,
    questionCount: QUESTION_TYPES.reduce((sum, type) => sum + questionsByType[type], 0),
    questionsByType,
    examCount: totals?.exam_count ?? 0,
    finishedAttemptCount: totals?.finished_count ?? 0,
    inProgressAttemptCount: totals?.in_progress_count ?? 0,
    databaseBytes: (pageCount?.page_count ?? 0) * (pageSize?.page_size ?? 0),
  };
}
