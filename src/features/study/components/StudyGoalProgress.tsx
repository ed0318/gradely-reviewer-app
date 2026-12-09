import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { ProgressBar } from '@/components/ProgressBar';
import { color, font } from '@/theme/theme';
import type { GoalView } from '../studyCardView';

/**
 * Row 2 of Home's Study goals card: "12 of 20 today", the bar, and the streak
 * on the same line. A met goal says "Goal met" in words beside a check, so it
 * is never a color alone. The line wraps at large text.
 */
export function StudyGoalProgress({ view }: { view: GoalView }) {
  return (
    <View style={styles.root}>
      <View style={styles.line}>
        <View style={styles.count}>
          <Text style={styles.label}>
            <Text style={styles.number}>{view.count}</Text> of <Text style={styles.number}>{view.goal}</Text> today
          </Text>
          {view.isMet && (
            <View style={styles.met}>
              <Icon name="check" size={16} color={color.ok} />
              <Text style={styles.metLabel}>Goal met</Text>
            </View>
          )}
        </View>
        {view.streak !== null && (
          <Text style={styles.label}>
            <Text style={styles.number}>{view.streak}</Text>-day streak
          </Text>
        )}
      </View>
      <View style={styles.bar} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <ProgressBar progress={view.progress} />
      </View>
      {view.carryOverText && <Text style={styles.carryOver}>{view.carryOverText}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: 18, paddingVertical: 14 },
  line: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 12, rowGap: 4 },
  count: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 10 },
  label: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.ink },
  number: { fontFamily: font.monoStrong },
  met: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metLabel: { fontFamily: font.rowTitle, fontSize: 13, color: color.ok },
  bar: { flexDirection: 'row', marginTop: 10 },
  carryOver: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 8 },
});
