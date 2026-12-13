import React from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { AD_PRIVACY_CHOICES_FAILED, useAdPrivacyChoices } from '@/features/points/ads/hooks/useAdPrivacyChoices';
import { color } from '@/theme/theme';
import { summarizeBackupSetting } from '../backupRowSummary';
import { useBackupSetting } from '../hooks/useBackupSetting';

/**
 * Settings' "Your data" group: a row to the Backup and restore screen, with its schedule, and a clay "Backup off" flag
 * while it is folded. A second row, "Ad privacy choices", opens Google's consent form; it is there only while Earn is
 * on and Google says the choice is required (the EEA and UK), and then the group's summary reads "Backup and privacy".
 */
export function BackupSettingsSection() {
  const router = useRouter();
  const { isLoaded, setting } = useBackupSetting();
  const adPrivacy = useAdPrivacyChoices();
  const summary = isLoaded ? summarizeBackupSetting(setting) : null;
  const showsAdPrivacy = isEarnPointsOn && adPrivacy.isRequired;

  const rows: SettingRow[] = [
    {
      icon: 'backup',
      label: 'Backup and restore',
      value: summary?.value,
      valueColor: summary?.isOff ? color.clay : color.inkMuted,
      onPress: () => router.push('/settings/backup'),
    },
  ];
  if (showsAdPrivacy) {
    rows.push({
      icon: 'lock',
      label: 'Ad privacy choices',
      onPress: () => {
        void adPrivacy.open().then((didOpen) => {
          if (!didOpen) Alert.alert('Ad privacy choices', AD_PRIVACY_CHOICES_FAILED);
        });
      },
    });
  }

  return (
    <SettingsSection
      icon="data"
      title="Your data"
      summary={showsAdPrivacy ? 'Backup and privacy' : 'Backup and restore'}
      badge={summary?.isOff ? 'Backup off' : undefined}
      badgeColor={color.clay}
      rows={rows}
    />
  );
}
