import { Alert } from 'react-native';
import { usePreventRemove } from 'expo-router/react-navigation';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { parseBackupDate } from '../backupDates';
import { useAutoBackupControls } from './useAutoBackupControls';
import { useBackupBusy } from './useBackupBusy';
import { useBackupFileActions } from './useBackupFileActions';
import { useBackupFiles } from './useBackupFiles';
import { useBackupRun } from './useBackupRun';
import { useCloudActions } from './useCloudActions';
import { useCloudStatus } from './useCloudStatus';
import { useRestoreFlow } from './useRestoreFlow';

/**
 * Everything the Backup and restore screen needs, from the pieces that each own
 * one job: the file list, Back up now, the restore, the cloud and the
 * automatic backup. They share one `busy`, so only one thing runs at a time.
 */
export function useBackupScreen() {
  const busyState = useBackupBusy();
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const { files, hasReadError } = useBackupFiles();
  const autoBackup = useAutoBackupControls();
  const cloud = useCloudStatus();
  const backup = useBackupRun(busyState);
  const restore = useRestoreFlow(busyState, confirmDelete, files);
  const cloudActions = useCloudActions(busyState, restore.restoreIncoming);
  const fileActions = useBackupFileActions(busyState, confirmDelete);

  const { busy } = busyState;
  // Every way off the screen: the BackBar, Android's back and the iOS edge swipe.
  usePreventRemove(backup.isBackingUp || busy === 'restore', () =>
    busy === 'restore'
      ? Alert.alert('Restoring', 'Stay on this screen until the restore is done.')
      : Alert.alert('Backing up', 'Stay on this screen until the backup is done, or tap Cancel to stop it.'),
  );

  // The header says when the last backup of this account was made; a file of another account is not an answer to that.
  const lastBackupDate = parseBackupDate(files.find((file) => file.isMine)?.createdAt ?? null);

  return { busy, files, hasReadError, lastBackupDate, autoBackup, cloud, backup, restore, cloudActions, fileActions, confirmModal };
}
