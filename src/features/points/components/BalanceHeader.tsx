import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { formatPoints } from '@/lib/pointUnits';
import { color, font, space } from '@/theme/theme';
import { BELOW_ZERO_NOTE, describeBalanceSpoken, isBalanceBelowZero } from '../refundWords';

/** The top of History: "Points you can use", the balance, and Get more points, in a ruled card as on the Points tab. */
export function BalanceHeader({ balanceUnits, onGetPoints }: { balanceUnits: number | null; onGetPoints: () => void }) {
  const amount = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  // Read from the live balance, so a purchase that pays the debt off turns the red amount and the note back to normal here.
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  return (
    <View style={styles.wrap}>
      <Card style={styles.card}>
        <View accessible accessibilityLabel={`Points you can use: ${balanceUnits === null ? amount : describeBalanceSpoken(balanceUnits)}.${isBelowZero ? ` ${BELOW_ZERO_NOTE}` : ''}`}>
          <Text style={styles.eyebrow}>POINTS YOU CAN USE</Text>
          <Text style={[styles.amount, isBelowZero && styles.amountBelowZero]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {amount}
          </Text>
          {isBelowZero && <Text style={styles.belowZeroNote}>{BELOW_ZERO_NOTE}</Text>}
        </View>
        <Button label="Get more points" onPress={onGetPoints} style={styles.button} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.gutter, marginBottom: space.section },
  card: { padding: 18, gap: 14 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  amount: { fontFamily: font.title, fontSize: 38, letterSpacing: -0.8, color: color.ink, marginTop: 4 },
  amountBelowZero: { color: color.rust },
  belowZeroNote: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.rust, marginTop: 4 },
  button: { minHeight: 52 },
});
