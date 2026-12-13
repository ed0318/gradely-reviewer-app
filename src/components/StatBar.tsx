import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';

/**
 * One labelled bar: the name, a track filled to `fraction`, and the number. Ported from gradely-app. The number is
 * always drawn, so the fill is never the only carrier of the value.
 */
export function StatBar({
  label,
  fraction,
  valueLabel,
  fillColor = color.primary,
  labelWidth = 96,
}: {
  label: string;
  fraction: number;
  valueLabel: string;
  fillColor?: string;
  labelWidth?: number;
}) {
  return (
    <View style={styles.row} accessible accessibilityLabel={`${label}, ${valueLabel}`}>
      <Text style={[styles.label, { width: labelWidth }]} numberOfLines={1}>
        {label}
      </Text>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${Math.max(0, Math.min(1, fraction)) * 100}%`, backgroundColor: fillColor }]} />
      </View>
      <Text numberOfLines={1} style={[styles.value, { color: fillColor === color.primary ? color.ink : fillColor }]}>{valueLabel}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 32 },
  label: { fontFamily: font.uiRegular, fontSize: 13.5, color: color.ink },
  track: { flex: 1, height: 5, borderRadius: 999, backgroundColor: color.rule, overflow: 'hidden' },
  fill: { height: 5, borderRadius: 999 },
  value: { minWidth: 40, textAlign: 'right', fontFamily: font.mono, fontSize: 13 },
});
