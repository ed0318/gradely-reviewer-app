import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { Screen } from '@/components/Screen';
import { space } from '@/theme/theme';
import { BackupActionsRow } from '@/features/backup/components/BackupActionsRow';
import { AutoBackupCard } from '@/features/backup/components/AutoBackupCard';
import { BackupHeader } from '@/features/backup/components/BackupHeader';
import { BackupLockNotes } from '@/features/backup/components/BackupLockNotes';
import { CloudBackupCard } from '@/features/backup/components/CloudBackupCard';
import { DeviceBackupList } from '@/features/backup/components/DeviceBackupList';
import { RestoringModal } from '@/features/backup/components/RestoringModal';
import { SHOWS_CLOUD_CARD } from '@/features/backup/cloudPlatform';
import { useBackupScreen } from '@/features/backup/hooks/useBackupScreen';

/** gradely-app's Backup and restore: back up now, restore a file, the automatic schedule, the cloud and the files on this phone. */
export default function BackupScreen() {
  const { busy, files, hasReadError, lastBackupDate, autoBackup, cloud, backup, restore, cloudActions, fileActions, confirmModal } = useBackupScreen();

  return (
    <Screen>
      <BackBar label="Settings" />
      <BackupHeader lastBackupDate={lastBackupDate} />
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <BackupActionsRow
          isBackingUp={backup.isBackingUp}
          isCancelling={backup.isCancelling}
          isUploading={backup.isUploading}
          isFinishing={backup.isFinishing}
          percent={backup.percent}
          isOtherBusy={busy !== null && !backup.isBackingUp}
          isPicking={busy === 'import'}
          onBackUp={backup.start}
          onCancel={backup.cancel}
          onRestoreFile={restore.pickAndRestore}
        />
        {/* Off while backing up, along with the Restore file button above. */}
        <View style={backup.isBackingUp && styles.lockedArea}>
          {autoBackup.isLoaded && <AutoBackupCard setting={autoBackup.setting} onToggle={autoBackup.toggle} onChooseFrequency={autoBackup.chooseFrequency} />}
          {SHOWS_CLOUD_CARD && cloud.isLoaded && <CloudBackupCard status={cloud.status} setting={autoBackup.setting} busy={busy} actions={cloudActions} />}
          <DeviceBackupList
            files={files}
            hasReadError={hasReadError}
            isCloudOn={cloud.status !== null}
            isBusy={busy !== null}
            onRestore={restore.requestRestore}
            onShare={fileActions.share}
            onDelete={fileActions.remove}
          />
          <BackupLockNotes />
        </View>
      </ScrollView>
      {confirmModal}
      <RestoringModal visible={busy === 'restore'} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  lockedArea: { opacity: 0.45, pointerEvents: 'none' },
});
