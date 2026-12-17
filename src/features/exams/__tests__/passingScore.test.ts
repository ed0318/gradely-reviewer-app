import { describe, expect, it } from 'vitest';
import { PASSING_PERCENT, isPassingScore } from '../passingScore';

describe('isPassingScore', () => {
  it('the pass mark is 75%', () => {
    expect(PASSING_PERCENT).toBe(75);
  });

  it.each([
    [15, 20, true],
    [14, 20, false],
    [3, 4, true],
    [1, 1, true],
    [0, 1, false],
    [0, 0, false],
    [5, 0, false],
    [0, 10, false],
  ])('%d of %d is %s', (score, total, expected) => {
    expect(isPassingScore(score, total)).toBe(expected);
  });

  it('is not thrown off by points with decimals', () => {
    // 0.1 + 0.2 style sums arrive already rounded to hundredths.
    expect(isPassingScore(0.75, 1)).toBe(true);
    expect(isPassingScore(0.74, 1)).toBe(false);
    expect(isPassingScore(2.7, 3.6)).toBe(true);
  });
});
