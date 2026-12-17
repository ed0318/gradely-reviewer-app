import { describe, expect, it } from 'vitest';
import { isPassingScore } from '../passingScore';

/** QA (T-A8): `isPassingScore` exactly at, and one step under, the built-in 75% mark. */

describe('isPassingScore at its boundaries', () => {
  it.each([4, 8, 20, 40, 100])('a %d-item exam: exactly 75% passes, one item under fails', (items) => {
    const needed = 0.75 * items;
    expect(isPassingScore(needed, items)).toBe(true);
    expect(isPassingScore(needed - 1, items)).toBe(false);
  });

  it('a 1-item exam passes only when it is right', () => {
    expect(isPassingScore(1, 1)).toBe(true);
    expect(isPassingScore(0, 1)).toBe(false);
  });

  it('a mark between items rounds against the student: 3 items needs all 3', () => {
    expect(isPassingScore(2, 3)).toBe(false);
    expect(isPassingScore(3, 3)).toBe(true);
  });

  it('weighted points: 7.5 of 10 passes, 7.49 does not, and quarter points are exact', () => {
    expect(isPassingScore(7.5, 10)).toBe(true);
    expect(isPassingScore(7.49, 10)).toBe(false);
    expect(isPassingScore(0.75, 1)).toBe(true);
    expect(isPassingScore(3.75, 5)).toBe(true);
  });

  it('float sums that land a hair under the mark still pass (0.1 + 0.2 style)', () => {
    expect(isPassingScore(0.1 + 0.2 + 0.45, 1)).toBe(true);
    expect(isPassingScore(14.999999999, 20)).toBe(true);
  });

  it('never passes a zero or negative total, and a negative score never passes', () => {
    expect(isPassingScore(0, 0)).toBe(false);
    expect(isPassingScore(10, -10)).toBe(false);
    expect(isPassingScore(-5, 20)).toBe(false);
  });

  it('a full score passes', () => {
    expect(isPassingScore(100, 100)).toBe(true);
  });
});
