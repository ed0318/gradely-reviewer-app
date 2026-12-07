import { useCallback } from 'react';
import { Alert } from 'react-native';
import type { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { explainBackupError } from '../actions';
import { announceForScreenReader } from '../backupAnnounce';
import { announceBackupsChanged } from '../backupChangeSignal';
import { deleteBackup, isBackupOnPhone, shareBackup, type BackupFile } from '../backupFiles';
import type { BackupBusy } from './useBackupBusy';

type ConfirmDelete = ReturnType<typeof useConfirmDelete>['confirmDelete'];

export type BackupFileActions = {
  share: (file: BackupFile) => void;
  /** Asks first, then deletes the file from this phone. */
  remove: (file: BackupFile) => void;
};

/** The Share and Delete buttons on a file in the list. */
export function useBackupFileActions({ run }: BackupBusy, confirmDelete: ConfirmDelete): BackupFileActions {
  const share = useCallback((file: BackupFile) => void run('share', () => shareBackup(file.uri)), [run]);

  const remove = useCallback(
    (file: BackupFile) =>
      confirmDelete({
        title: `Delete ${file.name}?`,
        cascadeItems: [
          { label: 'The file leaves this device', detail: 'Your topics and exams are not touched.' },
          { label: 'It cannot be recovered', detail: 'Any copy you shared elsewhere still works.' },
        ],
        onConfirm: () => {
          try {
            deleteBackup(file.uri);
          } catch (error) {
            // Only a file that is no longer there counts as deleted; any other failure is told, and nothing is announced as deleted.
            if (isBackupOnPhone(file.uri)) {
              console.warn('[reviewer] a backup was not deleted', error);
              Alert.alert('Backup', explainBackupError(error));
              return;
            }
          }
          announceBackupsChanged();
          announceForScreenReader(`${file.name} deleted.`);
        },
      }),
    [confirmDelete],
  );

  return { share, remove };
}
