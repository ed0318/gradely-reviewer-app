import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { useBackupsChangeVersion } from '../backupChangeSignal';
import { discardIncoming, listBackups, type BackupFile } from '../backupFiles';

/**
 * The backups on this phone, newest first as the repository lists them. Read
 * again whenever something announces a change (a backup written, a file
 * uploaded, a restore done) and each time the screen comes back to the front.
 * A backup brought down from the cloud to restore is gone by the time the
 * screen is back in front, whether the restore went ahead or not.
 */
export function useBackupFiles(): { files: BackupFile[]; hasReadError: boolean; refresh: () => void } {
  const [files, setFiles] = useState<BackupFile[]>([]);
  /** The last read failed: an empty list then means "could not read", not "none". */
  const [hasReadError, setHasReadError] = useState(false);
  const isMountedRef = useIsMountedRef();
  const latestRequestRef = useRef(0);
  const changeVersion = useBackupsChangeVersion();

  const refresh = useCallback(() => {
    latestRequestRef.current += 1;
    const request = latestRequestRef.current;
    const isCurrent = () => isMountedRef.current && request === latestRequestRef.current;
    listBackups()
      .then((list) => {
        // A slower, older read never overwrites a newer one.
        if (!isCurrent()) return;
        setFiles(list);
        setHasReadError(false);
      })
      .catch((error: unknown) => {
        console.warn('[reviewer] the backups on this phone could not be read', error);
        if (isCurrent()) setHasReadError(true);
      });
  }, [isMountedRef]);

  useEffect(refresh, [refresh, changeVersion]);
  useFocusEffect(
    useCallback(() => {
      refresh();
      discardIncoming();
    }, [refresh]),
  );

  return { files, hasReadError, refresh };
}
