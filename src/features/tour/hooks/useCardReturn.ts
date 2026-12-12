import { useEffect, useRef } from 'react';
import { watchReturn, type ReturnWatch } from '../cardReturn';
import type { TourState } from '../machine';
import type { TourStep } from '../steps';
import { dispatchTour } from '../store';

/**
 * D18: after a tap on a final control the tour sits as a handle so the person can work. This brings the card
 * back by itself on their next landing on the step's screen or a tab, once they have left where they tapped.
 * It watches only a handle that came from such a tap; one put aside with the card's own button stays put.
 */
export function useCardReturn(tour: TourState, step: TourStep | undefined, pathname: string): void {
  const watch = useRef<ReturnWatch | null>(null);
  const isWatching = tour.running && tour.mode === 'handle' && tour.returns;
  const place = step?.place;

  useEffect(() => {
    if (!isWatching || !place) {
      watch.current = null;
      return;
    }
    const result = watchReturn(watch.current, pathname, place);
    watch.current = result.watch;
    if (result.isDue) dispatchTour({ type: 'expand' });
  }, [isWatching, place, pathname]);
}
