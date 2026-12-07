import { useSyncExternalStore } from 'react';
import { isApiMocked } from '../config';

/**
 * DEV ONLY: what the fake ad network does when asked for an ad. "Plays" shows
 * the fake ad screen; "No ad ready" fails the request the way an ad network
 * with nothing to show does, so the no-fill path can be tried by hand.
 *
 * It exists only with the dummy API in a development build (the same gate as
 * the dummy store and the offline switch). Settings shows the switch.
 */
export type MockAdMode = 'plays' | 'none';

export const isMockAdAvailable = isApiMocked && typeof __DEV__ !== 'undefined' && __DEV__;

let mode: MockAdMode = 'plays';
const listeners = new Set<() => void>();

export function getMockAdMode(): MockAdMode {
  return mode;
}

export function setMockAdMode(next: MockAdMode): void {
  if (!isMockAdAvailable) return;
  mode = next;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useMockAdMode(): MockAdMode {
  return useSyncExternalStore(subscribe, getMockAdMode);
}
