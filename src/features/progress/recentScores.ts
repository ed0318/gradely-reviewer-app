import type { WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { calculatePercent } from '@/features/exams/formatExam';
import { formatDayMonth } from './progressFormat';

/** How many finished exams Recent scores draws. The change line compares the newest half with the half before it. */
export const RECENT_SCORES_LIMIT = 10;

export type RecentScoreBar = { attemptId: string; examName: string; finishedAt: number; percent: number };

export type RecentScores = {
  /** Oldest first, so the newest is the last bar (the way the chart draws them). */
  bars: RecentScoreBar[];
  /** Whole percent, the mean of the bars; null with no bars. */
  averagePercent: number | null;
  /** Newest half's mean minus the half before, in whole percent; only when the bars fill the limit. */
  changePercent: number | null;
};

const mean = (percents: readonly number[]) => percents.reduce((sum, percent) => sum + percent, 0) / percents.length;

/**
 * The last finished attempts with points to score, as percents, from the attempts Weak spots already read (no
 * query of its own). An attempt with a total of 0 has no percent and is left out.
 */
export function buildRecentScores(attempts: readonly WeakSpotsWindowAttempt[], limit: number = RECENT_SCORES_LIMIT): RecentScores {
  const newestFirst = attempts
    .filter((attempt) => attempt.totalPoints !== null && attempt.totalPoints > 0)
    .sort((a, b) => (b.finishedAt ?? 0) - (a.finishedAt ?? 0) || b.attemptNumber - a.attemptNumber || b.id.localeCompare(a.id))
    .slice(0, limit);
  const bars = newestFirst
    .map((attempt) => ({ attemptId: attempt.id, examName: attempt.examName, finishedAt: attempt.finishedAt ?? 0, percent: calculatePercent(attempt.score ?? 0, attempt.totalPoints ?? 0) }))
    .reverse();
  if (bars.length === 0) return { bars, averagePercent: null, changePercent: null };
  const half = Math.floor(limit / 2);
  const hasChange = bars.length === limit && half > 0;
  const percents = bars.map((bar) => bar.percent);
  return {
    bars,
    averagePercent: Math.round(mean(percents)),
    changePercent: hasChange ? Math.round(mean(percents.slice(-half))) - Math.round(mean(percents.slice(-2 * half, -half))) : null,
  };
}

/* The words of Recent scores (copy: docs/specs/reviewer-redesign.md, "Copy (Phase 1)", key prefix `progress.scores`). */

export const RECENT_SCORES_EYEBROW = 'RECENT SCORES';

export const formatRecentScoresTitle = (count: number) => (count === 1 ? 'Last score' : `Last ${count} scores`);

export const formatAverageLine = (averagePercent: number) => `Average ${averagePercent}%`;

export type ChangeLine = { text: string; direction: 'up' | 'down' | 'same' };

/** "Up 6% on the 5 before"; the difference is in whole percent between the two averages, never a relative change. */
export function describeChange(changePercent: number, half: number = RECENT_SCORES_LIMIT / 2): ChangeLine {
  if (changePercent > 0) return { direction: 'up', text: `Up ${changePercent}% on the ${half} before` };
  if (changePercent < 0) return { direction: 'down', text: `Down ${-changePercent}% on the ${half} before` };
  return { direction: 'same', text: `No change from the ${half} before` };
}

/** One spoken sentence for the whole chart, newest first (D-3). */
export function describeRecentScoresChart(bars: readonly RecentScoreBar[]): string {
  const newestFirst = [...bars].reverse().map((bar) => `${bar.examName}, ${formatDayMonth(bar.finishedAt)}, ${bar.percent} percent`);
  return `${formatRecentScoresTitle(bars.length)}, newest first. ${newestFirst.join('. ')}.`;
}
