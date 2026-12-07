import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { useBackupsChangeVersion } from '../backupChangeSignal';
import { readCloudStatus, type CloudStatus } from '../cloudStatus';

export type CloudStatusState = {
  /** False until the first read has answered (or failed: the card then shows as not connected). */
  isLoaded: boolean;
  /** Null when Google Drive (Android) or iCloud Drive (iPhone) is not on. */
  status: CloudStatus | null;
};

/**
 * Whether the cloud is on, what is waiting for it and when a file last
 * reached it. Read again on a change and whenever the screen comes back to the
 * front, which is when iOS may have finished sending a file to iCloud.
 */
export function useCloudStatus(): CloudStatusState {
  const [state, setState] = useState<CloudStatusState>({ isLoaded: false, status: null });
  const isMountedRef = useIsMountedRef();
  const latestRequestRef = useRef(0);
  const changeVersion = useBackupsChangeVersion();

  const read = useCallback(() => {
    latestRequestRef.current += 1;
    const request = latestRequestRef.current;
    readCloudStatus()
      .then((status) => {
        if (isMountedRef.current && request === latestRequestRef.current) setState({ isLoaded: true, status });
      })
      .catch((error: unknown) => {
        console.warn('[reviewer] the cloud status could not be read', error);
        // The card still appears: with what was last known, or as not connected.
        if (isMountedRef.current && request === latestRequestRef.current) setState((current) => ({ isLoaded: true, status: current.status }));
      });
  }, [isMountedRef]);

  useEffect(read, [read, changeVersion]);
  useFocusEffect(read);

  return state;
}
