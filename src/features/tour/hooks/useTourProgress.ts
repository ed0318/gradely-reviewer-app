import { useLocalQuery } from '@/lib/query';
import { readTourProgress, tourProgressKey } from '../queries';
import type { TourProgress } from '../steps';

/**
 * What the phone already holds, for the Done ticks. Read again whenever the tour or the screen moves on, and
 * when a save on another screen marks `['local', 'summary']` stale. A failed read logs and leaves the ticks off
 * (or as they were).
 *
 * The overlay is mounted in the root layout, outside every route screen, so it has no navigation focus:
 * `focusGated: false` makes the query count as always in front and `useIsFocused` is never called.
 */
export function useTourProgress(mode: string, pathname: string): TourProgress | null {
  const { data } = useLocalQuery({ queryKey: tourProgressKey(mode, pathname), queryFn: readTourProgress, focusGated: false });
  return data ?? null;
}
