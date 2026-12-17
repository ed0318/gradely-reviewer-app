import { useSyncExternalStore } from 'react';
import { isServerLastUnreachable, subscribeToReachability } from '@/api/connectivity';

/** True while the server's last answer was "no answer" (seen from the app's own requests, no NetInfo). Unknown counts as reachable. */
export function useIsServerUnreachable(): boolean {
  return useSyncExternalStore(subscribeToReachability, isServerLastUnreachable, isServerLastUnreachable);
}
