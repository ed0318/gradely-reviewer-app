import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { backUpNow, type BackupResult } from '../actions';
import { announceForScreenReader } from '../backupAnnounce';
import { describeBackedUp } from '../backupCopy';
import { BackupCancelled } from '../backupErrors';
import { CLOUD_NAME, IS_IPHONE } from '../cloudPlatform';
import type { BackupBusy } from './useBackupBusy';

export type BackupRunState = {
  isBackingUp: boolean;
  /** How far the backup has got, in whole percent; null until reading starts. */
  percent: number | null;
  isCancelling: boolean;
  /** The file is written and going up to the cloud. It cannot be cancelled then. */
  isUploading: boolean;
  /** The file is written and being finished (kept, or about to go up). It cannot be cancelled then either. */
  isFinishing: boolean;
  start: () => void;
  cancel: () => void;
};

/**
 * Back up now. While it runs the person stays on the screen and every other
 * control is off, so it ends either done or cancelled from its own button.
 * A cancelled backup says nothing on screen (nothing was kept) but is spoken
 * to a screen reader, which would otherwise get no answer to the tap.
 */
export function useBackupRun({ busy, run }: BackupBusy): BackupRunState {
  const [percent, setPercent] = useState<number | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [isFinishing, setIsFinishing] = useState(false);
  const stopRef = useRef<AbortController | null>(null);
  // Set the moment the file is written, before the screen shows it: a Cancel tapped in between does nothing.
  const isWrittenRef = useRef(false);
  const isMountedRef = useIsMountedRef();

  useEffect(() => () => stopRef.current?.abort(), []);

  const start = useCallback(() => {
    void run('backup', async () => {
      const controller = new AbortController();
      stopRef.current = controller;
      announceForScreenReader('Backing up. Tap Cancel to stop.');
      let result: BackupResult;
      try {
        // In whole percent: React skips a set to the same number, so the screen redraws ~100 times, not at every step.
        result = await backUpNow(
          (fraction) => {
            if (isMountedRef.current) setPercent(Math.floor(fraction * 100));
          },
          controller.signal,
          {
            onWritten: () => {
              isWrittenRef.current = true;
              if (isMountedRef.current) setIsFinishing(true);
            },
            onUploading: () => {
              if (isMountedRef.current) setIsUploading(true);
              announceForScreenReader(`Uploading to ${CLOUD_NAME}.`);
            },
          },
        );
      } catch (error) {
        if (error instanceof BackupCancelled) {
          announceForScreenReader('Backup cancelled. Nothing was saved.');
          return;
        }
        throw error;
      } finally {
        stopRef.current = null;
        isWrittenRef.current = false;
        if (isMountedRef.current) {
          setPercent(null);
          setIsCancelling(false);
          setIsUploading(false);
          setIsFinishing(false);
        }
      }
      const { title, message } = describeBackedUp(result, IS_IPHONE);
      Alert.alert(title, message);
    });
  }, [run, isMountedRef]);

  const cancel = useCallback(() => {
    if (isWrittenRef.current) return;
    setIsCancelling(true);
    stopRef.current?.abort();
  }, []);

  return { isBackingUp: busy === 'backup', percent, isCancelling, isUploading, isFinishing, start, cancel };
}
