import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, radius } from '@/theme/theme';

/** The marks that say a state by shape, never by colour alone: a filled dot, an empty ring, a flag. */
export function QuestionMapMarks({ isAnswered, isFlagged, tint, flagTint = color.rust }: { isAnswered: boolean; isFlagged: boolean; tint: string; flagTint?: string }) {
  return (
    <View style={styles.marks} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View style={[styles.dot, isAnswered ? { backgroundColor: tint, borderColor: tint } : { borderColor: tint }]} />
      {isFlagged && <Icon name="flag" size={13} color={flagTint} />}
    </View>
  );
}

const styles = StyleSheet.create({
  marks: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 13 },
  dot: { width: 8, height: 8, borderRadius: radius.pill, borderWidth: 1.5 },
});
