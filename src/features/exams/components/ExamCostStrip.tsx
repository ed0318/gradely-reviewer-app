import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { formatPoints, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { color, font, radius } from '@/theme/theme';

/** "30 items × 0.25 = 7.5 points": the price in the highlighter yellow. Never a float: units to points for display only. */
export function ExamCostStrip({ itemCount, costUnits }: { itemCount: number; costUnits: number }) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`${itemCount} items at ${formatPoints(UNITS_PER_EXAM_ITEM)} point each is ${formatPoints(costUnits)} points`}>
      <Text style={styles.sum}>
        {itemCount} items × {formatPoints(UNITS_PER_EXAM_ITEM)}
      </Text>
      <Text style={styles.total}>
        <Text style={styles.amount}>{formatPoints(costUnits)}</Text> points
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.field, backgroundColor: color.highlight },
  sum: { fontFamily: font.mono, fontSize: 14, color: color.inkMuted },
  total: { fontFamily: font.uiRegular, fontSize: 13, color: color.ink },
  amount: { fontFamily: font.monoStrong, fontSize: 18 },
});
