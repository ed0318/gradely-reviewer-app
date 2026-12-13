import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { useCheapestPackPrice } from '@/features/points/hooks/useCheapestPackPrice';
import { BELOW_ZERO_EXAM_REASON, isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPoints } from '@/lib/pointUnits';
import { describeNotEnoughTitle, type ExamNeed } from '../notEnoughWords';
import { color, font, radius } from '@/theme/theme';

type Props = {
  /** What the exam asked for; null when the phone stopped a retake first because the balance is below zero (its item count was never read). */
  need: ExamNeed | null;
  balanceUnits: number | null;
  /** "Buy points": the Buy screen directly, not the Points tab. */
  onBuyPoints: () => void;
  /** "Earn points": given only while Earn points is on; without it the button is not drawn. */
  onEarnPoints?: () => void;
};

/** Mockup 11: the server said 402 (or the balance is already below zero). Nothing was charged and nothing was saved. */
export function NotEnoughPointsSheet({ need, balanceUnits, onBuyPoints, onEarnPoints }: Props) {
  // From the server's pack list, so a repricing needs no app change; no price until it is read.
  const cheapestPrice = useCheapestPackPrice();
  const balanceText = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  return (
    <View style={styles.root}>
      <Text style={styles.eyebrow}>NOT ENOUGH POINTS</Text>
      <Text style={styles.title} accessibilityRole="header">
        {describeNotEnoughTitle(balanceUnits, need)}
      </Text>
      {isBalanceBelowZero(balanceUnits) && <Text style={styles.reason}>{BELOW_ZERO_EXAM_REASON}</Text>}
      <View style={styles.table}>
        {need !== null && (
          <View style={[styles.cell, styles.cellDivider]}>
            <Text style={styles.cellLabel}>NEEDED</Text>
            <Text style={styles.cellValue}>{formatPoints(need.neededUnits)}</Text>
          </View>
        )}
        <View style={styles.cell}>
          <Text style={styles.cellLabel}>BALANCE</Text>
          <Text style={[styles.cellValue, { color: color.rust }]}>{balanceText}</Text>
        </View>
      </View>
      <Button label={cheapestPrice ? `Buy points · from ${cheapestPrice}` : 'Buy points'} onPress={onBuyPoints} />
      {onEarnPoints && <Button label="Earn points" variant="quiet" onPress={onEarnPoints} />}
      <Text style={styles.note}>Your topics, questions and past scores stay on this phone.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 14, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 22 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 12, letterSpacing: 1, color: color.rust },
  title: { fontFamily: font.title, fontSize: 26, lineHeight: 30, color: color.ink },
  reason: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.rust },
  table: { flexDirection: 'row', borderWidth: 1, borderColor: color.line, borderRadius: radius.card, overflow: 'hidden' },
  cell: { flex: 1, padding: 12, gap: 2 },
  cellDivider: { borderRightWidth: 1, borderRightColor: color.rule },
  cellLabel: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  cellValue: { fontFamily: font.monoStrong, fontSize: 22, color: color.ink },
  note: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted, textAlign: 'center' },
});
