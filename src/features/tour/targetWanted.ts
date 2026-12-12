import { resolveLink, wantedTargets } from './resolveLink';
import { TOUR_STEPS, type TargetId } from './steps';
import type { TourState } from './machine';

/**
 * What Show me wants of one target on the screen in front:
 *  - 'none': nothing; it is not in the chain's current link, or Show me is not running.
 *  - 'points': it is lit, and a tap on it only moves the chain on (a tab, the way there, a row to open).
 *  - 'ends': it is lit, and a tap on it ends the chain (the final link, or a fallback).
 */
export type TargetWanted = 'none' | 'points' | 'ends';

export function targetWantedFor(tour: TourState, pathname: string, id: TargetId): TargetWanted {
  if (!tour.running || tour.mode !== 'spotlight') return 'none';
  const step = TOUR_STEPS[tour.step];
  if (!step) return 'none';
  const { link, isFinal } = resolveLink(step, pathname);
  if (!wantedTargets(link).includes(id)) return 'none';
  return isFinal || link.fallback?.target === id ? 'ends' : 'points';
}
