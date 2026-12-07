import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Card } from '@/components/Card';
import { Eyebrow } from '@/components/Eyebrow';
import { Segmented } from '@/components/Segmented';
import type { AutoBackupFrequency, AutoBackupSetting } from '@/db/records';
import { color, font, space } from '@/theme/theme';
import { describeAutoBackup } from '../backupCopy';
import { FREQUENCY_LABELS } from '../backupRowSummary';

const FREQUENCY_OPTIONS = (Object.keys(FREQUENCY_LABELS) as AutoBackupFrequency[]).map((key) => ({ key, label: FREQUENCY_LABELS[key] }));

type Props = {
  setting: AutoBackupSetting;
  onToggle: () => void;
  onChooseFrequency: (frequency: AutoBackupFrequency) => void;
};

/** AUTOMATIC BACKUP: the On/Off switch, Daily/Weekly/Monthly, and a note on when it runs. */
export function AutoBackupCard({ setting, onToggle, onChooseFrequency }: Props) {
  return (
    <>
      <Eyebrow
        label="AUTOMATIC BACKUP"
        trailing={
          <Pressable
            hitSlop={{ top: 14, bottom: 14, left: 12, right: 12 }}
            accessibilityRole="switch"
            accessibilityLabel="Automatic backup"
            accessibilityState={{ checked: setting.isEnabled }}
            onPress={onToggle}
          >
            {/* The switch says its own state, so the word is hidden from the reader. */}
            <Text style={styles.toggleLabel} accessibilityElementsHidden importantForAccessibility="no">
              {setting.isEnabled ? 'On' : 'Off'}
            </Text>
          </Pressable>
        }
      />
      <Card style={styles.card}>
        <Segmented value={setting.frequency} onChange={(key) => onChooseFrequency(key as AutoBackupFrequency)} options={FREQUENCY_OPTIONS} />
        <Text style={styles.note}>{describeAutoBackup(setting)}</Text>
      </Card>
    </>
  );
}

const styles = StyleSheet.create({
  card: { padding: 14, paddingHorizontal: 16, marginBottom: space.section },
  note: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 18, color: color.inkMuted, marginTop: 12 },
  toggleLabel: { fontFamily: font.eyebrow, fontSize: 12.5, color: color.primary },
});
