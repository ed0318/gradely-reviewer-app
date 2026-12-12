import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { useLocalQuery } from '@/lib/query';
import { discardIncoming, type BackupFile } from '../backupFiles';
import { BACKUP_FILES_KEY, readBackupFilesNow } from '../queries';

const NO_FILES: BackupFile[] = [];

/**
 * The backups on this phone, newest first as the repository lists them, as the query `['backup', 'files']`.
 * Read when the screen opens, when something marks it stale (a backup written, a file uploaded, a restore
 * done) and each time the screen comes back to the front, because the file system can change outside the app.
 * A backup brought down from the cloud to restore is gone by the time the screen is back in front, whether the
 * restore went ahead or not.
 */
export function useBackupFiles(): { files: BackupFile[]; hasReadError: boolean; refresh: () => void } {
  const { data, lastFailure, refetch } = useLocalQuery({ queryKey: BACKUP_FILES_KEY, queryFn: readBackupFilesNow, rereadOnFocus: 'always' });

  useFocusEffect(
    useCallback(() => {
      discardIncoming();
    }, []),
  );

  // The last read failed: an empty list then means "could not read", not "none".
  return { files: data ?? NO_FILES, hasReadError: lastFailure !== null, refresh: refetch };
}
