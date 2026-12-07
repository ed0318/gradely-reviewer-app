import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { formatPoints } from '@/lib/pointUnits';
import { usePoints } from '@/state/PointsProvider';
import { color, font, radius } from '@/theme/theme';
import { Icon } from './Icon';

/**
 * The balance beside the picture in every tab's header, where gradely-app has
 * its bell; it opens Points. "–" until the server has reported a balance.
 */
export function PointsButton() {
  const router = useRouter();
  const { balanceUnits } = usePoints();
  const amount = balanceUnits === null ? '–' : formatPoints(balanceUnits);
  return (
    <Pressable
      onPress={() => router.push('/points')}
      hitSlop={{ top: 10, left: 8, right: 6, bottom: 6 }}
      style={({ pressed }) => [styles.pill, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={balanceUnits === null ? 'Points' : `${amount} points`}
    >
      <Icon name="points" size={15} color={color.clay} />
      <Text style={styles.amount}>{amount}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 32,
    paddingHorizontal: 11,
    borderRadius: radius.pill,
    backgroundColor: color.highlight,
  },
  amount: { fontFamily: font.monoStrong, fontSize: 13, color: color.ink },
});
