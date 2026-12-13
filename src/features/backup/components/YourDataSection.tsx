import React from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { SettingsSection } from '@/features/account/components/settings/SettingsSection';
import { useDataCounts } from '@/features/dataSummary/hooks/useDataCounts';
import { describeCountsLine, formatCountsLine } from '@/features/dataSummary/dataSummaryView';
import { isEarnPointsOn } from '@/features/points/earnPointsSwitch';
import { AD_PRIVACY_CHOICES_FAILED, useAdPrivacyChoices } from '@/features/points/ads/hooks/useAdPrivacyChoices';
import { color } from '@/theme/theme';
import { summarizeBackupSetting } from '../backupRowSummary';
import { useBackupSetting } from '../hooks/useBackupSetting';

/**
 * Settings' "Your data" group: a row to the Backup and restore screen, with its schedule, and a clay "Backup off" flag
 * while it is folded. Then Data summary, valued "topics · questions · exams" once the phone has been read (empty until
 * then; the screen never waits on it). A last row, "Ad privacy choices", opens Google's consent form; it is there only
 * while Earn is on and Google says the choice is required (the EEA and UK), and then the summary adds "privacy".
 */
export function YourDataSection() {
  const router = useRouter();
  const { isLoaded, setting } = useBackupSetting();
  const adPrivacy = useAdPrivacyChoices();
  const counts = useDataCounts();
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
    {
      icon: 'data',
      label: 'Data summary',
      value: counts ? formatCountsLine(counts) : undefined,
      spokenLabel: counts ? `Data summary, ${describeCountsLine(counts)}` : undefined,
      onPress: () => router.push('/settings/data-summary'),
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
      summary={showsAdPrivacy ? 'Backup, data summary, privacy' : 'Backup, data summary'}
      badge={summary?.isOff ? 'Backup off' : undefined}
      badgeColor={color.clay}
      rows={rows}
    />
  );
}
