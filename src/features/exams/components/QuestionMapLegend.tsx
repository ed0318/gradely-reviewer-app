import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import { QuestionMapMarks } from './QuestionMapMarks';

/** "Answered · Not answered · Flagged", each beside the mark the cells use for it. */
export function QuestionMapLegend() {
  return (
    <View style={styles.root} accessible accessibilityLabel="Answered. Not answered. Flagged.">
      <View style={styles.item}>
        <QuestionMapMarks isAnswered isFlagged={false} tint={color.primary} />
        <Text style={styles.label}>Answered</Text>
      </View>
      <View style={styles.item}>
        <QuestionMapMarks isAnswered={false} isFlagged={false} tint={color.inkMuted} />
        <Text style={styles.label}>Not answered</Text>
      </View>
      <View style={styles.item}>
        <Icon name="flag" size={13} color={color.rust} />
        <Text style={styles.label}>Flagged</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 16, rowGap: 6 },
  item: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  label: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
