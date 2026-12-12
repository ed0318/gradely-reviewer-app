import { beforeEach, describe, expect, it, vi } from 'vitest';
import { guardSavedTour } from '../savedTourGuard';
import { TOUR_LENGTH } from '../steps';

const progress = { topicCount: 2, questionCount: 5, examCount: 0, hasStudyGoal: false };

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('a tour saved by the 8-step build (D11)', () => {
  it('keeps auto and resumes at the first step not done, never at the old index', async () => {
    const saved = await guardSavedTour({ auto: true, step: 6 }, async () => progress);
    expect(saved).toEqual({ auto: true, step: 4, length: TOUR_LENGTH });
  });

  it('resumes at step 1 when the phone cannot be read', async () => {
    const saved = await guardSavedTour({ auto: true, step: 6 }, async () => Promise.reject(new Error('database')));
    expect(saved).toEqual({ auto: true, step: 0, length: TOUR_LENGTH });
  });

  it('treats a different length as old too', async () => {
    expect((await guardSavedTour({ auto: true, step: 7, length: 8 }, async () => progress)).step).toBe(4);
  });

  it('leaves a file with the current length alone, and reads nothing', async () => {
    const read = vi.fn(async () => progress);
    const saved = { auto: true, step: 7, length: TOUR_LENGTH };
    expect(await guardSavedTour(saved, read)).toBe(saved);
    expect(read).not.toHaveBeenCalled();
  });

  it('leaves a skipped tour alone, and reads nothing', async () => {
    const read = vi.fn(async () => progress);
    const saved = { auto: false, step: 0 };
    expect(await guardSavedTour(saved, read)).toBe(saved);
    expect(read).not.toHaveBeenCalled();
  });
});
