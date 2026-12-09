import { useCallback } from 'react';
import { router } from 'expo-router';
import { openDatabase } from '@/db/client';
import { summarizeLocalData } from '@/db/repositories/localData';
import { firstStepNotDone } from '../steps';
import { dispatchTour } from '../store';

/**
 * Settings → Take the tour: starts at the first step the phone has not earned, then returns to Home so
 * Show me opens each screen from a known place. It runs the tour without turning the automatic tour on.
 * If the phone cannot be read, it starts at step 1.
 */
export function useTakeTheTour(): () => void {
  return useCallback(() => {
    void openDatabase()
      .then(summarizeLocalData)
      .then(firstStepNotDone, (error: unknown) => {
        console.warn('[reviewer] tour start not read', error);
        return 0;
      })
      .then((step) => {
        dispatchTour({ type: 'startManual', step });
        router.dismissTo('/');
      });
  }, []);
}
