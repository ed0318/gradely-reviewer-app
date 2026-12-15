import { describe, expect, it } from 'vitest';
import { calculatePercent, describeScoreChange, formatClock, formatDuration, formatScorePoints, isBestSoFar } from '../formatExam';

describe('exam words and numbers', () => {
  it('formats the clock and the time taken', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(754)).toBe('12:34');
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatDuration(45)).toBe('45 s');
    expect(formatDuration(720)).toBe('12 min');
    expect(formatDuration(754)).toBe('12 min 34 s');
  });

  it('works out the percent, and 0 for nothing to score', () => {
    expect(calculatePercent(26, 30)).toBe(87);
    expect(calculatePercent(0, 0)).toBe(0);
  });

  it('rounds the percent half up, even where floating point would round it down', () => {
    expect(calculatePercent(29, 200)).toBe(15); // 14.5
    expect(calculatePercent(7, 8)).toBe(88); // 87.5
    expect(calculatePercent(1, 8)).toBe(13); // 12.5
    expect(calculatePercent(0.25, 200)).toBe(0); // 0.125
    expect(calculatePercent(29.5, 200)).toBe(15); // 14.75
    expect(calculatePercent(28.75, 200)).toBe(14); // 14.375
    expect(calculatePercent(0.29, 2)).toBe(15); // 14.5
    expect(calculatePercent(1.13, 2)).toBe(57); // 56.5
    expect(calculatePercent(30, 30)).toBe(100);
    expect(calculatePercent(5, -1)).toBe(0);
    expect(formatScorePoints(7.5)).toBe('7.5');
    expect(formatScorePoints(26)).toBe('26');
  });

  it('describes the change from last time', () => {
    expect(describeScoreChange(null, { score: 26, totalPoints: 30 })).toBeNull();
    expect(describeScoreChange({ score: 24, totalPoints: 30 }, { score: 26, totalPoints: 30 })).toBe('+2 from last time');
    expect(describeScoreChange({ score: 26, totalPoints: 30 }, { score: 24, totalPoints: 30 })).toBe('−2 from last time');
    expect(describeScoreChange({ score: 26, totalPoints: 30 }, { score: 26, totalPoints: 30 })).toBe('same as last time');
    // The missed-only retake has fewer points, so shares are compared.
    expect(describeScoreChange({ score: 20, totalPoints: 30 }, { score: 4, totalPoints: 4 })).toBe('+33% from last time');
  });

  it('knows a best score, and needs another attempt to mean anything', () => {
    expect(isBestSoFar(null, { score: 30, totalPoints: 30 })).toBe(false);
    expect(isBestSoFar({ score: 24, totalPoints: 30 }, { score: 26, totalPoints: 30 })).toBe(true);
    expect(isBestSoFar({ score: 27, totalPoints: 30 }, { score: 26, totalPoints: 30 })).toBe(false);
    expect(isBestSoFar({ score: 9, totalPoints: 10 }, { score: 27, totalPoints: 30 })).toBe(true);
  });
});
