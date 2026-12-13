import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { describeBalanceSpoken, isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPoints } from '@/lib/pointUnits';
import { usePoints } from '@/state/PointsProvider';
import { color, font, radius } from '@/theme/theme';
import { Icon } from './Icon';
import { HEADER_PILL_HIT_SLOP } from './touchSlop';

/**
 * The balance in every tab's header, left of the bell and the picture; it
 * switches to the Points tab. "–" until the server has reported a balance.
 */
export function PointsButton() {
  const router = useRouter();
  const { balanceUnits } = usePoints();
  const amount = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  // Below zero after a refund: red, and the minus sign says it too, so colour is not the only signal.
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  return (
    <Pressable
      // `navigate` switches to the Points tab, and does nothing when it is already the open one (never stacks a second copy).
      onPress={() => router.navigate('/points')}
      hitSlop={HEADER_PILL_HIT_SLOP}
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={balanceUnits === null ? 'Points' : `${describeBalanceSpoken(balanceUnits)}${isBelowZero ? ', below zero' : ''}`}
    >
      <Icon name="points" size={15} color={color.clay} />
      {/* Grows with the system text size to twice normal; the pill grows with it, never cuts it. */}
      <Text style={[styles.amount, isBelowZero && styles.amountBelowZero]} numberOfLines={1} maxFontSizeMultiplier={2}>
        {amount}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 32,
    paddingVertical: 4,
    flexShrink: 0,
    alignSelf: 'center',
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: color.highlight,
  },
  amount: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
  amountBelowZero: { color: color.rust },
});
