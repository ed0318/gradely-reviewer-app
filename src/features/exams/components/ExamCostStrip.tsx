import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { describePoints } from '@/features/points/pointWords';
import { formatPoints, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { color, font, radius } from '@/theme/theme';

type Props = {
  itemCount: number;
  costUnits: number;
  /** The topic's questions. Over the 100 an exam holds, a muted line under the strip says only some are used. */
  questionCount?: number;
};

/** "30 items × 0.25 point = 7.5 points": the price in the highlighter yellow. Never a float: units to points for display only. */
export function ExamCostStrip({ itemCount, costUnits, questionCount = itemCount }: Props) {
  const itemsText = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  const eachText = describePoints(UNITS_PER_EXAM_ITEM);
  const amountText = formatPoints(costUnits);
  const unitWord = describePoints(costUnits).slice(amountText.length);
  const capNote = questionCount > itemCount ? `${itemCount} of ${questionCount.toLocaleString('en-US')} questions, picked at random` : null;
  return (
    <View style={styles.wrap}>
      <View style={styles.root} accessible accessibilityLabel={`${itemsText} at ${eachText} each is ${describePoints(costUnits)}`}>
        <Text style={styles.sum}>
          {itemsText} × {eachText}
        </Text>
        <Text style={styles.total}>
          <Text style={styles.amount}>{amountText}</Text>
          {unitWord}
        </Text>
      </View>
      {capNote && <Text style={styles.note}>{capNote}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.field, backgroundColor: color.highlight },
  note: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  sum: { fontFamily: font.mono, fontSize: 14, color: color.inkMuted },
  total: { fontFamily: font.uiRegular, fontSize: 13, color: color.ink },
  amount: { fontFamily: font.monoStrong, fontSize: 18 },
});
