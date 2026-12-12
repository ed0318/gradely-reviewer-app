import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import type { HistoryRow } from '../historyRows';

/** "Exam name · 30 items" over when it happened, and the signed points on the right (purchases green, +). */
export const HistoryRowItem = memo(function HistoryRowItem({ row }: { row: HistoryRow }) {
  // A row that changed nothing ("0") has no sign to set apart.
  const hasSign = row.amount.startsWith('+') || row.amount.startsWith('−');
  return (
    <View style={styles.row} accessible accessibilityLabel={row.spokenLabel}>
      <View style={styles.iconDisc} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Icon name={row.icon} size={18} color={color.primary} />
      </View>
      <View style={styles.text}>
        <Text style={styles.title} numberOfLines={1}>
          {row.title}
        </Text>
        <Text style={styles.when}>{row.when}</Text>
      </View>
      <Text style={[styles.amount, row.isGain && styles.amountGain]}>
        {hasSign ? <Text style={styles.sign}>{row.amount.slice(0, 1)}</Text> : null}
        {hasSign ? row.amount.slice(1) : row.amount}
      </Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 52, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: color.rule },
  iconDisc: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: color.primaryTint },
  text: { flex: 1, minWidth: 0, gap: 1 },
  title: { fontFamily: font.rowTitle, fontSize: 14, lineHeight: 19, color: color.ink },
  when: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 16, color: color.inkMuted },
  amount: { fontFamily: font.monoStrong, fontSize: 14.5, color: color.ink, flexShrink: 0 },
  // The mono face draws the minus sign like a hyphen: the sign is set in the proportional face, where U+2212 is a true minus.
  sign: { fontFamily: font.uiBold },
  amountGain: { color: color.ok },
});
