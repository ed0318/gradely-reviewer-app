import { openDatabase } from '@/db/client';
import type { WeakSpotsJudgedItem, WeakSpotsTopicMenu, WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { getExamProgressStats, listLatestFinishedScores, type ExamProgressStats } from '@/db/repositories/progress';
import { listWeakSpotsJudgedItems, listWeakSpotsTopicMenu, listWeakSpotsWindow } from '@/db/repositories/weakSpotsReads';
import { calculatePercent } from '@/features/exams/formatExam';
import { CHART_BAR_COUNT, type ChartInput } from './chartBars';
import { WEAK_SPOTS_WINDOW } from './weakSpots';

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

/** The Weak spots topic menu: the count of every finished attempt and one entry per topic that still has some. One grouped query. */
export async function loadWeakSpotsMenu(): Promise<WeakSpotsTopicMenu> {
  return listWeakSpotsTopicMenu(await openDatabase());
}

/** The newest 30 finished attempts of one topic, or of everything when `topicId` is null. One query. */
export async function loadWeakSpotsWindow(topicId: string | null): Promise<WeakSpotsWindowAttempt[]> {
  return listWeakSpotsWindow(await openDatabase(), topicId, WEAK_SPOTS_WINDOW);
}

/** The judged items of the given attempts, each attempt's in the order asked. One query for the whole window. */
export async function loadWeakSpotsItems(attemptIds: readonly string[]): Promise<WeakSpotsJudgedItem[]> {
  return listWeakSpotsJudgedItems(await openDatabase(), attemptIds);
}
