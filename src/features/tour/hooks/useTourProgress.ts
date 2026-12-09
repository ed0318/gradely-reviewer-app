import { useEffect, useState } from 'react';
import { openDatabase } from '@/db/client';
import { summarizeLocalData } from '@/db/repositories/localData';
import type { TourProgress } from '../steps';

/**
 * What the phone already holds, for the Done ticks. Read again whenever the tour or the screen moves on:
 * a save on another screen is caught by the next move. A failed read logs and leaves the ticks off.
 */
export function useTourProgress(mode: string, pathname: string): TourProgress | null {
  const [progress, setProgress] = useState<TourProgress | null>(null);
  useEffect(() => {
    let isMounted = true;
    void openDatabase()
      .then(summarizeLocalData)
      .then((summary) => {
        if (isMounted) setProgress(summary);
      })
      .catch((error: unknown) => console.warn('[reviewer] tour progress not read', error));
    return () => {
      isMounted = false;
    };
  }, [mode, pathname]);
  return progress;
}
