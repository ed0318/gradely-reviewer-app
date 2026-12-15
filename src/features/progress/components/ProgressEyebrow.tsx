import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Eyebrow } from '@/components/Eyebrow';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, font } from '@/theme/theme';

type Props = { label: string; count?: string | number };

/**
 * The shared Eyebrow, announced as a heading. Local to Progress: the shared Eyebrow is not changed.
 * At large text a section with a count draws its own wrapping row (the same label and ruled count box), because the
 * shared row never wraps and pushes the count off the right edge.
 */
export function ProgressEyebrow({ label, count }: Props) {
  const isLargeText = useIsLargeText();
  if (!isLargeText || count == null) {
    return (
      <View accessibilityRole="header">
        <Eyebrow label={label} count={count} />
      </View>
    );
  }
  return (
    <View accessibilityRole="header" style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.countBox}>
        <Text style={styles.count} maxFontSizeMultiplier={1.4}>
          {count}
        </Text>
      </View>
    </View>
  );
}

// Same tokens as the shared Eyebrow, so the look is the one at normal size; only the row wraps.
const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 8, rowGap: 4, marginBottom: 9 },
  label: { flexShrink: 1, fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted },
  countBox: {
    minWidth: 24,
    minHeight: 20,
    paddingVertical: 1,
    paddingHorizontal: 6,
    borderRadius: 4,
    borderWidth: 1,
    borderColor: color.line,
    backgroundColor: color.paper,
    alignItems: 'center',
    justifyContent: 'center',
  },
  count: { fontFamily: font.eyebrow, fontSize: 11, color: color.inkMuted },
});
