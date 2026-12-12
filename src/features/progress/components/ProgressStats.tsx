import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, font } from '@/theme/theme';
import { formatPercentOrDash } from '../progressFormat';
import type { ExamProgressStats } from '@/db/repositories/progress';

function Stat({ label, value, hasRule, isStacked }: { label: string; value: string; hasRule: boolean; isStacked: boolean }) {
  return (
    <View style={[styles.stat, hasRule && (isStacked ? styles.ruleBelow : styles.rule)]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );
}

/** Best, Avg and Tries for the exam on show. */
export function ProgressStats({ stats }: { stats: ExamProgressStats }) {
  // At large text the three go one under another, label left and value right, the rules turned flat: side by side
  // "100%" was wider than its 69pt column.
  const isLargeText = useIsLargeText();
  return (
    <Card style={isLargeText ? styles.rootStacked : styles.root}>
      <Stat label="BEST" value={formatPercentOrDash(stats.bestFraction)} hasRule isStacked={isLargeText} />
      <Stat label="AVG" value={formatPercentOrDash(stats.averageFraction)} hasRule isStacked={isLargeText} />
      <Stat label="TRIES" value={String(stats.tries)} hasRule={false} isStacked={isLargeText} />
    </Card>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row' },
  rootStacked: { flexDirection: 'column' },
  stat: { flex: 1, minWidth: 0, minHeight: 44, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', justifyContent: 'space-between', gap: 4, paddingVertical: 8, paddingHorizontal: 12 },
  rule: { borderRightWidth: 1, borderRightColor: color.rule },
  ruleBelow: { borderBottomWidth: 1, borderBottomColor: color.rule },
  label: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.7, color: color.inkMuted },
  value: { fontFamily: font.monoStrong, fontSize: 17, color: color.ink },
});
