import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { FormMessage } from '@/components/FormMessage';
import { describePoints } from '@/features/points/pointWords';
import { isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPoints } from '@/lib/pointUnits';
import { color, font, space } from '@/theme/theme';

type Props = {
  isScheduled: boolean;
  costUnits: number;
  balanceUnits: number | null;
  balanceAfter: number | null;
  problem: string | null;
  isBusy: boolean;
  isDisabled: boolean;
  onSubmit: () => void;
};

/** "Balance after 142 → 134.5" and the button: "Create & start" or "Schedule exam", with the price on it. */
export function CreateExamFooter({ isScheduled, costUnits, balanceUnits, balanceAfter, problem, isBusy, isDisabled, onSubmit }: Props) {
  const price = describePoints(costUnits);
  const label = isScheduled ? 'Schedule exam' : 'Create & start';
  return (
    <View style={styles.root}>
      <FormMessage text={problem} />
      <View style={styles.balance}>
        <Text style={styles.balanceLabel}>Balance after</Text>
        <Text style={styles.balanceValue}>
          {balanceUnits === null ? '–' : <Text style={[styles.before, isBalanceBelowZero(balanceUnits) && styles.belowZero]}>{formatPoints(balanceUnits)} → </Text>}
          {balanceAfter === null ? '' : <Text style={isBalanceBelowZero(balanceAfter) ? styles.belowZero : undefined}>{formatPoints(balanceAfter)}</Text>}
        </Text>
      </View>
      <Button
        label={label}
        accessibilityLabel={`${label}, ${price}`}
        onPress={onSubmit}
        isBusy={isBusy}
        isDisabled={isDisabled}
        trailing={
          <View style={styles.pill}>
            <Text style={styles.pillText}>{price}</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
  balance: { flexDirection: 'row', justifyContent: 'space-between' },
  balanceLabel: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted },
  balanceValue: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
  before: { fontFamily: font.mono, color: color.inkMuted },
  belowZero: { color: color.rust },
  pill: { paddingHorizontal: 10, paddingVertical: 3, borderRadius: 999, backgroundColor: color.highlight },
  pillText: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
});
