import React from 'react';
import { useRouter } from 'expo-router';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import { color } from '@/theme/theme';
import { summarizeBackupSetting } from '../backupRowSummary';
import { useBackupSetting } from '../hooks/useBackupSetting';

/** Settings' "Your data" group: one row to the Backup and restore screen, with its schedule, and a clay "Backup off" flag while it is folded. */
export function BackupSettingsSection() {
  const router = useRouter();
  const { isLoaded, setting } = useBackupSetting();
  const summary = isLoaded ? summarizeBackupSetting(setting) : null;
  return (
    <SettingsSection
      icon="data"
      title="Your data"
      summary="Backup and restore"
      badge={summary?.isOff ? 'Backup off' : undefined}
      badgeColor={color.clay}
      rows={[
        {
          icon: 'backup',
          label: 'Backup and restore',
          value: summary?.value,
          valueColor: summary?.isOff ? color.clay : color.inkMuted,
          onPress: () => router.push('/settings/backup'),
        },
      ]}
    />
  );
}
