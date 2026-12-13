import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { BELOW_ZERO_EXAM_REASON, isBalanceBelowZero } from '@/features/points/refundWords';
import { color, font, radius } from '@/theme/theme';

type Props = {
  itemCount: number;
  /** The topic's questions. Over the 100 an exam holds, a muted line under the strip says only some are used. */
  questionCount?: number;
  /** The balance the phone holds. Below zero (after a refund), a red line says why the exam cannot be started. */
  balanceUnits?: number | null;
};

/**
 * "30 items": the size of the exam, in the highlighter yellow. The price and the balance after are not here: the
 * footer's button carries the price and its line above carries the balance, so each shows once on the screen.
 */
export function ExamCostStrip({ itemCount, questionCount = itemCount, balanceUnits = null }: Props) {
  const itemsText = `${itemCount} ${itemCount === 1 ? 'item' : 'items'}`;
  const capNote = questionCount > itemCount ? `${itemCount} of ${questionCount.toLocaleString('en-US')} questions, picked at random` : null;
  return (
    <View style={styles.wrap}>
      <View style={styles.root} accessible accessibilityLabel={itemsText}>
        <Text style={styles.sum}>{itemsText}</Text>
      </View>
      {capNote && <Text style={styles.note}>{capNote}</Text>}
      {isBalanceBelowZero(balanceUnits) && (
        <Text style={styles.belowZero} accessibilityRole="alert">
          {BELOW_ZERO_EXAM_REASON}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  root: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 9, paddingHorizontal: 14, borderRadius: radius.field, backgroundColor: color.highlight },
  note: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
  belowZero: { fontFamily: font.uiRegular, fontSize: 12, lineHeight: 17, color: color.rust },
  sum: { fontFamily: font.monoStrong, fontSize: 15, color: color.ink },
});
