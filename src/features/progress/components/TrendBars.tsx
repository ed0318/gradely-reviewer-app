import React from 'react';
import { StyleSheet, View } from 'react-native';
import { color } from '@/theme/theme';

const BAR_WIDTH = 7;
const BAR_GAP = 3;
const FULL_HEIGHT = 24;
const OLDER_BAR = color.onNavyMuted;

/** A topic's last scores as small bars, the latest in navy, as the Exams chart draws them. Decoration: the row's label says the numbers. */
export function TrendBars({ percents }: { percents: readonly number[] }) {
  return (
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {percents.map((percent, index) => (
        <View
          // Percents repeat, but their place in the line does not.
          key={index}
          style={[styles.bar, { height: Math.max(2, Math.round((Math.min(100, Math.max(0, percent)) / 100) * FULL_HEIGHT)) }, index === percents.length - 1 && styles.latest]}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: FULL_HEIGHT, flexDirection: 'row', alignItems: 'flex-end', gap: BAR_GAP },
  bar: { width: BAR_WIDTH, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: OLDER_BAR },
  latest: { backgroundColor: color.primary },
});
