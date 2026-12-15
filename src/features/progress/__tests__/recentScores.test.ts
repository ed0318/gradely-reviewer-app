import { describe, expect, it } from 'vitest';
import type { WeakSpotsWindowAttempt } from '@/db/repositories/narrowReadRecords';
import { buildRecentScores, describeChange, describeRecentScoresChart, formatRecentScoresTitle } from '../recentScores';

const DAY = 86_400_000;
let counter = 0;

/** An attempt finished `daysAgo` days before a fixed day; the score is a percent of a 100-point exam. */
function attempt(percent: number, daysAgo: number, overrides: Partial<WeakSpotsWindowAttempt> = {}): WeakSpotsWindowAttempt {
  counter += 1;
  return {
    id: `a${counter}`,
    examId: `e${counter}`,
    examName: `Exam ${counter}`,
    topicId: 't1',
    topicTitle: 'Topic',
    attemptNumber: 1,
    finishedAt: 100 * DAY - daysAgo * DAY,
    score: percent,
    totalPoints: 100,
    ...overrides,
  };
}

/** `percents` newest first, one per day. */
const newestFirst = (percents: number[]) => percents.map((percent, index) => attempt(percent, index));

describe('buildRecentScores', () => {
  it('has nothing with no attempts', () => {
    expect(buildRecentScores([])).toEqual({ bars: [], averagePercent: null, changePercent: null });
  });

  it('draws 3 attempts oldest first with their average and no change line', () => {
    const scores = buildRecentScores(newestFirst([90, 60, 30]));
    expect(scores.bars.map((bar) => bar.percent)).toEqual([30, 60, 90]);
    expect(scores.averagePercent).toBe(60);
    expect(scores.changePercent).toBeNull();
  });

  it('keeps the 10 newest of 12, averages those 10 and shows the change of the newest 5 on the 5 before', () => {
    // Newest first: five 80s, five 60s, then two 0s that fall outside the 10.
    const scores = buildRecentScores(newestFirst([80, 80, 80, 80, 80, 60, 60, 60, 60, 60, 0, 0]));
    expect(scores.bars).toHaveLength(10);
    expect(scores.bars.map((bar) => bar.percent)).toEqual([60, 60, 60, 60, 60, 80, 80, 80, 80, 80]);
    expect(scores.averagePercent).toBe(70);
    expect(scores.changePercent).toBe(20);
  });

  it('shows the change only at exactly 10: 9 attempts have none', () => {
    expect(buildRecentScores(newestFirst([1, 2, 3, 4, 5, 6, 7, 8, 9])).changePercent).toBeNull();
    expect(buildRecentScores(newestFirst([1, 2, 3, 4, 5, 6, 7, 8, 9, 10])).changePercent).not.toBeNull();
  });

  it('reports a fall as a negative whole-percent difference of the two averages, never a relative change', () => {
    const scores = buildRecentScores(newestFirst([72, 72, 72, 72, 72, 78, 78, 78, 78, 78]));
    expect(scores.changePercent).toBe(-6);
  });

  it('leaves out an attempt with a total of 0 or none, and does not count it toward the 10', () => {
    const attempts = [attempt(50, 0, { totalPoints: 0 }), attempt(40, 1, { totalPoints: null, score: null }), attempt(80, 2)];
    const scores = buildRecentScores(attempts);
    expect(scores.bars.map((bar) => bar.percent)).toEqual([80]);
    expect(buildRecentScores([attempt(50, 0, { totalPoints: 0 })])).toEqual({ bars: [], averagePercent: null, changePercent: null });
  });

  it('rounds each percent half up (14.5 is 15) and the average half up (72.5 is 73)', () => {
    expect(buildRecentScores([attempt(14.5, 0)]).bars[0].percent).toBe(15);
    expect(buildRecentScores(newestFirst([73, 72])).averagePercent).toBe(73);
  });

  it('sorts by finish time, not by the order it is given', () => {
    const scores = buildRecentScores([attempt(10, 5), attempt(90, 0), attempt(50, 2)]);
    expect(scores.bars.map((bar) => bar.percent)).toEqual([10, 50, 90]);
  });

  it('takes a smaller limit when asked', () => {
    expect(buildRecentScores(newestFirst([1, 2, 3, 4, 5, 6]), 4).bars).toHaveLength(4);
  });
});

describe('the words of Recent scores', () => {
  it('titles the chart "Last score" for one and "Last n scores" for more', () => {
    expect(formatRecentScoresTitle(1)).toBe('Last score');
    expect(formatRecentScoresTitle(10)).toBe('Last 10 scores');
  });

  it('says Up, Down or No change with the plain difference', () => {
    expect(describeChange(6)).toEqual({ direction: 'up', text: 'Up 6% on the 5 before' });
    expect(describeChange(-4)).toEqual({ direction: 'down', text: 'Down 4% on the 5 before' });
    expect(describeChange(0)).toEqual({ direction: 'same', text: 'No change from the 5 before' });
  });

  it('reads the chart as one sentence, newest first', () => {
    const scores = buildRecentScores([attempt(80, 0, { examName: 'Drill' }), attempt(60, 3, { examName: 'Quiz' })]);
    const spoken = describeRecentScoresChart(scores.bars);
    expect(spoken.startsWith('Last 2 scores, newest first. Drill, ')).toBe(true);
    expect(spoken).toContain('80 percent. Quiz, ');
    expect(spoken.endsWith('60 percent.')).toBe(true);
  });
});
