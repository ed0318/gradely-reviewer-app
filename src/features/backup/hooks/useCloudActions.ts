import { useCallback } from 'react';
import { Alert } from 'react-native';
import { connectDrive, disconnectDrive, fetchLatestFromCloud, syncToCloud, turnOffICloud, turnOnICloud } from '../actions';
import { announceForScreenReader } from '../backupAnnounce';
import { describeUpload } from '../backupCopy';
import type { BackupFile } from '../backupFiles';
import { CLOUD_NAME, IS_IPHONE } from '../cloudPlatform';
import type { BackupBusy } from './useBackupBusy';

export type CloudActions = {
  connect: () => void;
  uploadNow: () => void;
  restoreLatest: () => void;
  disconnect: () => void;
};

/**
 * The cloud card's buttons. The card re-reads itself when each finishes
 * (the actions announce the change), so nothing is refetched here.
 */
export function useCloudActions({ run }: BackupBusy, restoreIncoming: (file: BackupFile) => void): CloudActions {
  const connect = useCallback(() => {
    void run('drive', async () => {
      if (IS_IPHONE) await turnOnICloud();
      else if (!(await connectDrive())) return;
      announceForScreenReader(`${CLOUD_NAME} connected.`);
    });
  }, [run]);

  const uploadNow = useCallback(() => {
    void run('drive', async () => {
      const alert = describeUpload(await syncToCloud(), IS_IPHONE);
      if (alert) Alert.alert(alert.title, alert.message);
    });
  }, [run]);

  /** The newest backup there, with no list to pick from, and no copy left on the phone once it is restored. */
  const restoreLatest = useCallback(() => {
    void run('drive', async () => {
      const latest = await fetchLatestFromCloud();
      if (!latest) {
        Alert.alert(CLOUD_NAME, `There are no Gradely Reviewer backups in your ${CLOUD_NAME} yet.`);
        return;
      }
      restoreIncoming(latest);
    });
  }, [run, restoreIncoming]);

  const disconnect = useCallback(() => {
    Alert.alert(IS_IPHONE ? 'Turn off iCloud Drive backup?' : 'Disconnect Google Drive?', `New backups stop going to ${CLOUD_NAME}. The backups already there stay.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: IS_IPHONE ? 'Turn off' : 'Disconnect',
        style: 'destructive',
        onPress: () =>
          void run('drive', async () => {
            await (IS_IPHONE ? turnOffICloud() : disconnectDrive());
            announceForScreenReader(`${CLOUD_NAME} backup turned off.`);
          }),
      },
    ]);
  }, [run]);

  return { connect, uploadNow, restoreLatest, disconnect };
}
