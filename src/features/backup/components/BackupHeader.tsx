import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';
import { formatBackupShortDay } from '../backupDates';

/** The title block under the back bar: when the last backup was made, then the screen's name. */
export function BackupHeader({ lastBackupDate }: { lastBackupDate: Date | null }) {
  return (
    <View style={styles.header}>
      <Text style={styles.eyebrow}>{lastBackupDate ? `LAST BACKUP ${formatBackupShortDay(lastBackupDate)}` : 'NO BACKUP YET'}</Text>
      <Text style={styles.title} accessibilityRole="header">
        Backup and restore
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 16 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  title: { fontFamily: font.title, fontSize: 30, letterSpacing: -0.6, color: color.ink, marginTop: 6 },
});
