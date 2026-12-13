import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { TourTarget } from '@/features/tour/TourTarget';
import { describeBalanceSpoken, isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPoints } from '@/lib/pointUnits';
import { usePoints } from '@/state/PointsProvider';
import { color, font, radius } from '@/theme/theme';
import { Icon } from './Icon';
import { useOpenOnce } from './useOpenOnce';
import { HEADER_PILL_HIT_SLOP } from './touchSlop';

/**
 * The balance in every tab's header, left of the bell and the picture; it opens
 * Points, which is a pushed screen (Back returns to the tab). "–" until the
 * server has reported a balance.
 */
export function PointsButton() {
  const router = useRouter();
  const pathname = usePathname();
  const openOnce = useOpenOnce();
  const { balanceUnits } = usePoints();
  const amount = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  // Below zero after a refund: red, and the minus sign says it too, so colour is not the only signal.
  const isBelowZero = isBalanceBelowZero(balanceUnits);
  return (
    <TourTarget id="header.points" hitSlop={HEADER_PILL_HIT_SLOP}>
      <Pressable
        // Nothing when Points is already in front, and one push only for a quick double tap (never stacks a second copy).
        onPress={() => pathname !== '/points' && openOnce(() => router.push('/points'))}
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
    </TourTarget>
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
