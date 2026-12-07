import { useCallback, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { explainBackupError } from '../actions';

/** What the Backup screen is doing. While one is going, every other control is off. */
export type BackupBusyKind = 'backup' | 'restore' | 'import' | 'drive' | 'share';

export type BackupBusy = {
  busy: BackupBusyKind | null;
  /** Runs `work` as `kind`. A failure is told to the person in their words, as a "Backup" alert. */
  run: (kind: BackupBusyKind, work: () => Promise<void>) => Promise<void>;
};

export function useBackupBusy(): BackupBusy {
  const [busy, setBusy] = useState<BackupBusyKind | null>(null);
  const isMountedRef = useIsMountedRef();
  // A second tap lands before the screen has re-rendered as busy: this makes it do nothing.
  const inFlightRef = useRef(false);

  const run = useCallback(
    async (kind: BackupBusyKind, work: () => Promise<void>) => {
      if (inFlightRef.current) return;
      inFlightRef.current = true;
      setBusy(kind);
      try {
        await work();
      } catch (error) {
        Alert.alert('Backup', explainBackupError(error));
      } finally {
        inFlightRef.current = false;
        if (isMountedRef.current) setBusy(null);
      }
    },
    [isMountedRef],
  );

  return { busy, run };
}
