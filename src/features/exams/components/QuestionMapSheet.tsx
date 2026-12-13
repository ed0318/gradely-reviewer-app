import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { Icon } from '@/components/Icon';
import { Sheet } from '@/components/Sheet';
import { useControlledSheet } from '@/components/useControlledSheet';
import { color, font } from '@/theme/theme';
import type { GivenAnswer } from '../attemptActions';
import { buildQuestionMapCells } from '../questionMapCells';
import { QuestionMapCell } from './QuestionMapCell';
import { QuestionMapLegend } from './QuestionMapLegend';

type Props = {
  visible: boolean;
  /** Only the flagged questions (opened from the Submit confirm). */
  flaggedOnly: boolean;
  questions: ReadonlyArray<{ id: string }>;
  given: Record<string, GivenAnswer>;
  currentIndex: number;
  onClose: () => void;
  onPick: (index: number) => void;
};

/**
 * The question list: every question as a numbered cell, marked answered, not answered or
 * flagged, so a flagged one is one tap away instead of a walk back with Previous.
 * A tap goes to that question and closes the sheet. Answers are already in state; nothing is read.
 */
export function QuestionMapSheet({ visible, flaggedOnly, questions, given, currentIndex, onClose, onPick }: Props) {
  const { sheetRef, onOpenChange } = useControlledSheet(visible, onClose);
  const { height } = useWindowDimensions();
  const cells = useMemo(() => buildQuestionMapCells(questions, given, currentIndex, flaggedOnly), [questions, given, currentIndex, flaggedOnly]);
  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange}>
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {flaggedOnly ? 'Flagged questions' : 'Questions'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close the question list">
            <Icon name="close" size={22} color={color.inkMuted} />
          </Pressable>
        </View>
        <Text style={styles.hint}>Tap a number to go to that question.</Text>
        <QuestionMapLegend />
        {/* A long exam scrolls inside the sheet instead of running off the bottom of the screen. */}
        <BottomSheetScrollView style={{ maxHeight: height * 0.5 }} contentContainerStyle={styles.grid} showsVerticalScrollIndicator={false}>
          {cells.map((cell) => (
            <QuestionMapCell key={cell.index} cell={cell} onPick={onPick} />
          ))}
        </BottomSheetScrollView>
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { flex: 1, fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.inkMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
});
