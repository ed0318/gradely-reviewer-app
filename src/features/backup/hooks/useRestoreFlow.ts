import { useCallback } from 'react';
import { Alert } from 'react-native';
import type { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { useAccount } from '@/state/AccountProvider';
import { restoreBackupFile } from '../actions';
import { describeFileWritten } from '../backupCopy';
import { parseBackupDate } from '../backupDates';
import { announceBackupsChanged } from '../backupChangeSignal';
import { deleteBackup, discardIncoming, importBackupFile, type BackupFile } from '../backupFiles';
import type { BackupBusy } from './useBackupBusy';

type ConfirmDelete = ReturnType<typeof useConfirmDelete>['confirmDelete'];

export type RestoreFlow = {
  /** Asks for the typed RESTORE, then restores the file. */
  requestRestore: (file: BackupFile) => void;
  /** Restore file: picks a backup from outside the app, then goes the same way. */
  pickAndRestore: () => void;
  /** A backup brought in from the cloud goes the same way as a picked one. */
  restoreIncoming: (file: BackupFile) => void;
};

/**
 * Restore: a typed confirmation, then the replace, then the person's profile
 * (which carries the restored photo) is applied to the open session. The file
 * the cloud brought down is deleted afterwards, whatever happened.
 */
export function useRestoreFlow({ run }: BackupBusy, confirmDelete: ConfirmDelete, knownFiles: readonly BackupFile[]): RestoreFlow {
  const { applyProfile } = useAccount();

  const restoreNow = useCallback(
    (file: BackupFile) =>
      run('restore', async () => {
        try {
          const outcome = await restoreBackupFile(file);
          if (outcome.kind === 'refused') {
            Alert.alert('Restore', outcome.message);
            return;
          }
          if (outcome.profile) applyProfile(outcome.profile);
          Alert.alert('Restored', 'Your topics and exams have been restored from the backup.');
        } finally {
          discardIncoming(file.uri);
        }
      }),
    [run, applyProfile],
  );

  const requestRestore = useCallback(
    (file: BackupFile) =>
      confirmDelete({
        title: 'Restore this backup?',
        confirmLabel: 'Restore',
        // A restore is a replacement, not a delete. It still deserves a typed
        // confirmation, but of the word for what is actually about to happen.
        confirmWord: 'RESTORE',
        cascadeHeading: 'WHAT HAPPENS',
        warning: "Your topics and exams are replaced, not merged. This can't be undone.",
        cascadeItems: [
          {
            label: 'The topics, questions, exams and scores on this phone are replaced',
            detail: 'Taken from the backup. Your points are not changed.',
          },
          { label: 'Anything since this backup is lost', detail: describeFileWritten(parseBackupDate(file.createdAt)) },
        ],
        onConfirm: () => void restoreNow(file),
      }),
    [confirmDelete, restoreNow],
  );

  const restoreIncoming = useCallback(
    (file: BackupFile) => {
      if (file.isMine) {
        // A picked file now sits in the phone's backups, so the list shows it.
        announceBackupsChanged();
        requestRestore(file);
        return;
      }
      // Not this person's, so it is not kept: dropped unless it was already on the phone's list (a hand-over file).
      if (knownFiles.some((known) => known.name === file.name)) discardIncoming(file.uri);
      else deleteBackup(file.uri);
      announceBackupsChanged();
      Alert.alert('Another account', 'That backup belongs to a different Gradely Reviewer account, so it cannot be opened here.');
    },
    [knownFiles, requestRestore],
  );

  const pickAndRestore = useCallback(
    () =>
      void run('import', async () => {
        const file = await importBackupFile();
        if (file) restoreIncoming(file);
      }),
    [run, restoreIncoming],
  );

  return { requestRestore, pickAndRestore, restoreIncoming };
}
