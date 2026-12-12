import { useSyncExternalStore } from 'react';
import { targetWantedFor, type TargetWanted } from '../targetWanted';
import type { TargetId } from '../steps';
import { getTour, subscribeTour } from '../store';

/**
 * Whether Show me wants this target, read through a selector: the answer is one of three words, so the wrapper
 * renders only when its own answer changes. A tour that sits on a card, in the list or as a handle never
 * renders the tab bar's five wrappers, which the tab indicator's fade runs under.
 */
export function useTargetWanted(id: TargetId, pathname: string): TargetWanted {
  return useSyncExternalStore(subscribeTour, () => targetWantedFor(getTour(), pathname, id));
}
