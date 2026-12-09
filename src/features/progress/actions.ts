import { openDatabase } from '@/db/client';
import { listFinishedAttemptsPage } from '@/db/repositories/attempts';
import {
  getExamProgressStats,
  listLatestFinishedScores,
  listProgressExams,
  type ExamProgressStats,
} from '@/db/repositories/progress';
import { readAttemptContent } from '@/features/exams/attemptActions';
import { calculatePercent } from '@/features/exams/formatExam';
import { CHART_BAR_COUNT, type ChartInput } from './chartBars';
import type { AttemptContent } from './weakSpots';
import type { IndexedAttempt } from './weakSpotsTopicFilter';

/**
 * Reads for Weak spots and for one exam's scores on the exam detail. All of it comes from the phone's database, so
 * both work with no connection.
 */

export type ExamSummary = {
  stats: ExamProgressStats;
  /** The last attempts, oldest first, ready for the chart. */
  chart: ChartInput[];
};

/** The stats row and the chart's bars: two queries, one for each. */
export async function loadExamSummary(examId: string): Promise<ExamSummary> {
  const database = await openDatabase();
  const [stats, latest] = await Promise.all([getExamProgressStats(database, examId), listLatestFinishedScores(database, examId, CHART_BAR_COUNT)]);
  const chart = latest.map((attempt) => ({ attemptNumber: attempt.attemptNumber, percent: calculatePercent(attempt.score, attempt.totalPoints) })).reverse();
  return { stats, chart };
}

/** The attempt index is read in pages this big, at most this many of them (2,000 attempts). */
export const INDEX_PAGE_SIZE = 200;
export const INDEX_MAX_PAGES = 10;

/**
 * Every finished attempt, newest first, each with its topic's title now: the light read the topic filter's
 * menu and windows come from. Pages of 200, one at a time, until a page comes back short or the 10th is read
 * (a typical student has one page). `listProgressExams` runs beside the first page. A page that fails fails
 * the whole read: counts from part of the index would be wrong. An aborted read stops between pages and
 * returns what it has; the caller drops it.
 */
export async function loadWeakSpotsIndex(signal: AbortSignal): Promise<IndexedAttempt[]> {
  const database = await openDatabase();
  const readPage = (pageNumber: number) => listFinishedAttemptsPage(database, { limit: INDEX_PAGE_SIZE, offset: pageNumber * INDEX_PAGE_SIZE });
  const [firstPage, exams] = await Promise.all([readPage(0), listProgressExams(database)]);
  const attempts = [...firstPage];
  let lastPage = firstPage;
  for (let pageNumber = 1; pageNumber < INDEX_MAX_PAGES && lastPage.length === INDEX_PAGE_SIZE && !signal.aborted; pageNumber += 1) {
    lastPage = await readPage(pageNumber);
    attempts.push(...lastPage);
  }
  const topicTitleByExam = new Map(exams.map((exam) => [exam.examId, exam.topicTitle]));
  return attempts.map((attempt) => ({ attempt, topicTitle: topicTitleByExam.get(attempt.examId) ?? null }));
}

/**
 * What each attempt of the window asked and answered, for Weak spots: two queries for each attempt, one
 * attempt at a time (60 at most for 30). They run in sequence so the phone's one connection is never
 * flooded and an aborted read stops at the next attempt; the caller drops whatever a stopped read returns.
 */
export async function loadWeakSpotsContent(attemptWindow: readonly IndexedAttempt[], signal: AbortSignal): Promise<AttemptContent[]> {
  const contents: AttemptContent[] = [];
  for (const { attempt, topicTitle } of attemptWindow) {
    if (signal.aborted) break;
    const { questions, answers } = await readAttemptContent(attempt.id);
    contents.push({ attempt, topicTitle, questions, answers });
  }
  return contents;
}
