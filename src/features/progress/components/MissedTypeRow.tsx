import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ProgressBar } from '@/components/ProgressBar';
import { color, font } from '@/theme/theme';
import type { MissedTypeRow as MissedTypeRowData } from '../weakSpots';
import { describeTypeRow, formatMissPercent, formatTypeCount, formatTypeName } from '../weakSpotsText';

/** One question type: its name, how often it was missed as a percent and as a bar, and the counts. Not tappable. */
export const MissedTypeRow = memo(function MissedTypeRow({ row }: { row: MissedTypeRowData }) {
  return (
    <View style={styles.row} accessible accessibilityLabel={describeTypeRow(row)}>
      <View style={styles.top}>
        <Text style={styles.name}>{formatTypeName(row.type)}</Text>
        <Text style={styles.percent}>{formatMissPercent(row.missed, row.missPercent)}</Text>
      </View>
      <View style={styles.bar}>
        <ProgressBar progress={row.missed / row.judged} />
      </View>
      <Text style={styles.count}>{formatTypeCount(row)}</Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
  top: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  name: { flexShrink: 1, fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  percent: { fontFamily: font.monoStrong, fontSize: 15, color: color.ink },
  // The bar sizes itself along a row, so it sits in one.
  bar: { flexDirection: 'row' },
  count: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
