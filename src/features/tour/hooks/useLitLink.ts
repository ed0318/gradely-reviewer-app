import { usePathname } from 'expo-router';
import { resolveLink, type LitLink } from '../resolveLink';
import { TOUR_STEPS, type TourStep } from '../steps';
import { useTour } from '../store';

export type LitState = { step: TourStep; link: LitLink; isFinal: boolean };

/**
 * What Show me wants lit right now, on the screen in front: null unless the tour is in its spotlight.
 * Follows the pathname, so the next link is picked up on its own as the person taps through the chain.
 */
export function useLitLink(): LitState | null {
  const tour = useTour();
  const pathname = usePathname();
  if (!tour.running || tour.mode !== 'spotlight') return null;
  const step = TOUR_STEPS[tour.step];
  return step ? { step, ...resolveLink(step, pathname) } : null;
}
