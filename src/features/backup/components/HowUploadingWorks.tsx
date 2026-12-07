import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { AutoBackupSetting } from '@/db/records';
import { color, font } from '@/theme/theme';
import { describeHowUploadingWorks } from '../backupCopy';
import { IS_IPHONE } from '../cloudPlatform';

/** The four numbered lines under the cloud card's "?" icon. */
export function HowUploadingWorks({ setting }: { setting: AutoBackupSetting }) {
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">
        HOW UPLOADING WORKS
      </Text>
      {describeHowUploadingWorks(setting, IS_IPHONE).map((line, index) => (
        <View key={line} style={styles.row}>
          <Text style={styles.number}>{index + 1}</Text>
          <Text style={styles.text}>{line}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: color.rule, gap: 8 },
  title: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 2 },
  row: { flexDirection: 'row', gap: 10 },
  number: { width: 16, fontFamily: font.eyebrow, fontSize: 12, lineHeight: 18, color: color.primary },
  text: { flex: 1, fontFamily: font.uiRegular, fontSize: 12, lineHeight: 18, color: color.inkMuted },
});
