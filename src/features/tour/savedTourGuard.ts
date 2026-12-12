import type { SavedTour } from './machine';
import { firstStepNotDone, TOUR_LENGTH, type TourProgress } from './steps';

/**
 * A `tour.json` saved by another build may count steps differently (the 8-step tour saved index 6 for
 * "Study goals", which is now "Take and retake"). One without the current `length` keeps `auto` but resumes
 * at the first step not done, never at the old index (D11). Only a tour that will reopen is worth reading the phone for.
 */
export async function guardSavedTour(saved: SavedTour, readProgress: () => Promise<TourProgress>): Promise<SavedTour> {
  if (!saved.auto || saved.length === TOUR_LENGTH) return saved;
  const progress = await readProgress().catch((error: unknown) => {
    console.warn('[reviewer] tour progress not read for a saved tour', error);
    return null;
  });
  return { auto: true, step: firstStepNotDone(progress), length: TOUR_LENGTH };
}
