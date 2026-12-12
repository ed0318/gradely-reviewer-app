import { useMemo } from 'react';
import { useLocalQuery } from '@/lib/query';
import { type CloudStatus } from '../cloudStatus';
import { CLOUD_STATUS_KEY, readCloudStatusNow } from '../queries';

export type CloudStatusState = {
  /** False until the first read has answered (or failed: the card then shows as not connected). */
  isLoaded: boolean;
  /** Null when Google Drive (Android) or iCloud Drive (iPhone) is not on. */
  status: CloudStatus | null;
};

/**
 * Whether the cloud is on, what is waiting for it and when a file last reached it, as the query
 * `['backup', 'cloud']`. Read when the screen opens, when a backup or a cloud change marks it stale, and
 * each time the screen comes back to the front, which is when iOS may have finished sending a file to iCloud.
 * A failed read keeps what the card showed, or shows it as not connected.
 */
export function useCloudStatus(): CloudStatusState {
  const { data, lastFailure } = useLocalQuery({ queryKey: CLOUD_STATUS_KEY, queryFn: readCloudStatusNow, rereadOnFocus: 'always' });
  const isLoaded = data !== undefined || lastFailure !== null;
  const status = data ?? null;
  return useMemo(() => ({ isLoaded, status }), [isLoaded, status]);
}
