import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, space } from '@/theme/theme';
import { describeGradeNote, TEMPLATE_IMPORT_WORDS } from '../templateImportWords';
import type { SchoolGrade } from '../templateTypes';

const WORDS = TEMPLATE_IMPORT_WORDS.questions;

type Props = { grade: SchoolGrade; onShowAll: () => void };

/** On a subject screen with a grade applied: "Showing Grade 5 only" and the way out. It scrolls with the list and does not change the saved pick. */
export function TemplateGradeNote({ grade, onShowAll }: Props) {
  return (
    <View style={styles.row}>
      <Text style={styles.note}>{describeGradeNote(grade)}</Text>
      <Pressable onPress={onShowAll} accessibilityRole="button" accessibilityLabel={WORDS.noGradeSetsAction} accessibilityHint={WORDS.noGradeSetsActionHint} hitSlop={{ left: 8, right: 8 }} style={styles.action}>
        <Text style={styles.actionText}>{WORDS.noGradeSetsAction}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: space.gutter, minHeight: 44 },
  note: { flex: 1, fontFamily: font.uiRegular, fontSize: 13.5, color: color.inkMuted },
  action: { minHeight: 44, justifyContent: 'center' },
  actionText: { fontFamily: font.eyebrow, fontSize: 14, color: color.primary },
});
