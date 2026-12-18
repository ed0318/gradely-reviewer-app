import { useSyncExternalStore } from 'react';
import { getFailedMusicTrackIds, subscribeToMusicFailures } from '../musicFailureMemory';

/** The tracks that could not play in this app session, for the "Cannot play" mark. */
export function useFailedMusicTrackIds(): ReadonlySet<string> {
  return useSyncExternalStore(subscribeToMusicFailures, getFailedMusicTrackIds, getFailedMusicTrackIds);
}
