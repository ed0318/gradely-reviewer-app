import React from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LARGE_TEXT } from '@/layout/useLayout';
import { color, font } from '@/theme/theme';

type Props = {
  label: string;
  name: string;
  /** The share as drawn, such as "35%" or "<1%". */
  percentText: string;
  /** A line under the name, such as "7 of 20 missed". */
  detail?: string;
  /** What a screen reader says for the whole row. */
  accessibilityLabel: string;
};

/** One fact of the summary: its label, the name with its percent beside it (under it at large text), and an optional detail. */
export function SummaryFactRow({ label, name, percentText, detail, accessibilityLabel }: Props) {
  const isLargeText = useWindowDimensions().fontScale > LARGE_TEXT;
  return (
    <View style={styles.row} accessible accessibilityLabel={accessibilityLabel}>
      <Text style={styles.label}>{label}</Text>
      <View style={[styles.value, isLargeText && styles.valueStacked]}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        <Text style={styles.percent}>{percentText}</Text>
      </View>
      {detail !== undefined && <Text style={styles.detail}>{detail}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { paddingHorizontal: 18, paddingVertical: 12, gap: 4 },
  label: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  value: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
  valueStacked: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  name: { flexShrink: 1, fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  percent: { fontFamily: font.monoStrong, fontSize: 17, color: color.ink },
  detail: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
