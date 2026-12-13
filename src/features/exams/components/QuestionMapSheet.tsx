import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
  const { bottom } = useSafeAreaInsets();
  const cells = useMemo(() => buildQuestionMapCells(questions, given, currentIndex, flaggedOnly), [questions, given, currentIndex, flaggedOnly]);
  return (
    <Sheet ref={sheetRef} onOpenChange={onOpenChange} isScrollable>
      {/* The whole sheet is the scroll view, so the sheet is measured by it and a long exam scrolls
          inside the window instead of running off the bottom of the screen. The header is its first
          child and sticks (stickyHeaderIndices), so the title and Close stay in view while the grid scrolls;
          it paints the sheet's own colour so the cells slide under it rather than showing through. */}
      <BottomSheetScrollView
        stickyHeaderIndices={[0]}
        contentContainerStyle={{ paddingBottom: 16 + bottom }}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <Text style={styles.title} accessibilityRole="header">
            {flaggedOnly ? 'Flagged questions' : 'Questions'}
          </Text>
          <Pressable onPress={onClose} hitSlop={8} style={styles.close} accessibilityRole="button" accessibilityLabel="Close the question list">
            <Icon name="close" size={22} color={color.inkMuted} />
          </Pressable>
        </View>
        <View style={styles.body}>
          <Text style={styles.hint}>Tap a number to go to that question.</Text>
          <QuestionMapLegend />
          <View style={styles.grid}>
            {cells.map((cell) => (
              <QuestionMapCell key={cell.index} cell={cell} onPick={onPick} />
            ))}
          </View>
        </View>
      </BottomSheetScrollView>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 12, backgroundColor: color.sheet },
  body: { gap: 12, paddingHorizontal: 20 },
  title: { flex: 1, fontFamily: font.title, fontSize: 24, lineHeight: 29, color: color.ink },
  close: { width: 44, height: 44, marginRight: -10, alignItems: 'center', justifyContent: 'center' },
  hint: { fontFamily: font.uiRegular, fontSize: 14, lineHeight: 20, color: color.inkMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4 },
});
