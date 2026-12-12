import { openDatabase } from '@/db/client';
import { summarizeLocalData } from '@/db/repositories/localData';
import type { QueryKey } from '@/lib/query';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { readStudySettingsView } from '@/features/study/queries';
import type { TourProgress } from './steps';

/**
 * The running tour's Done ticks: `[QUERY_ROOTS.local, 'summary', { mode, pathname }]`. The key changes on every tour step
 * and every route change, so each one reads once. A save that leaves the step where it is marks `['local', 'summary']` stale.
 */
export const tourProgressKey = (mode: string, pathname: string): QueryKey => [QUERY_ROOTS.local, 'summary', { mode, pathname }];

/**
 * What the phone already holds: the three counts and whether a study goal is set (an exam date or a daily goal).
 * A study read that fails leaves only that tick off: the counts still return.
 */
export async function readTourProgress(): Promise<TourProgress> {
  const [summary, hasStudyGoal] = await Promise.all([
    openDatabase().then(summarizeLocalData),
    readStudySettingsView().then(
      ({ settings }) => settings.examDate !== null || settings.dailyGoal !== null,
      (error: unknown) => {
        console.warn('[reviewer] tour study goal not read', error);
        return false;
      },
    ),
  ]);
  return { topicCount: summary.topicCount, questionCount: summary.questionCount, examCount: summary.examCount, hasStudyGoal };
}
