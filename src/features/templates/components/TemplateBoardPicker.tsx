import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Segmented } from '@/components/Segmented';
import { color, font } from '@/theme/theme';
import { BOARD_EXAMS } from '../levelSubjects';
import { TEMPLATE_IMPORT_WORDS } from '../templateImportWords';
import type { BoardExam } from '../templateTypes';

const BOARD_OPTIONS = BOARD_EXAMS.map(({ key, label }) => ({ key, label }));

type Props = { board: BoardExam; onChoose: (board: BoardExam) => void };

/** Board exam only: the label over the board choice (LET, CSE, Nursing, CPA). Shared by the import and browse subject screens. */
export function TemplateBoardPicker({ board, onChoose }: Props) {
  return (
    <View style={styles.board}>
      <Text style={styles.boardLabel}>{TEMPLATE_IMPORT_WORDS.subjects.boardLabel}</Text>
      <View style={styles.segmented}>
        <Segmented options={BOARD_OPTIONS} value={board} onChange={(key) => onChoose(key as BoardExam)} wrapAtLargeText />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  board: { marginBottom: 18 },
  boardLabel: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 1, color: color.inkMuted, marginBottom: 9 },
  segmented: { flexDirection: 'row' },
});
