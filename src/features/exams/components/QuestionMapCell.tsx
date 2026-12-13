import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { QuestionMapMarks } from './QuestionMapMarks';
import { describeQuestionCell, type QuestionMapCell as CellData } from '../questionMapCells';

type Props = { cell: CellData; onPick: (index: number) => void };

/** One question in the map: its number and its marks, 44 high, a tap goes there. */
export const QuestionMapCell = memo(function QuestionMapCell({ cell, onPick }: Props) {
  const tint = cell.isCurrent ? color.onPrimary : cell.isAnswered ? color.primary : color.inkMuted;
  return (
    <View style={styles.slot}>
      <Pressable
        onPress={() => onPick(cell.index)}
        accessibilityRole="button"
        accessibilityLabel={describeQuestionCell(cell)}
        accessibilityState={{ selected: cell.isCurrent }}
        style={[styles.cell, cell.isAnswered && styles.cellAnswered, cell.isFlagged && styles.cellFlagged, cell.isCurrent && styles.cellCurrent]}
      >
        <Text style={[styles.number, cell.isCurrent && styles.numberCurrent]}>{cell.number}</Text>
        <QuestionMapMarks isAnswered={cell.isAnswered} isFlagged={cell.isFlagged} tint={tint} flagTint={cell.isCurrent ? color.onPrimary : color.rust} />
      </Pressable>
    </View>
  );
});

const styles = StyleSheet.create({
  // Five to a row: each slot is a fifth of the sheet's width, the cell fills it with a little air between.
  slot: { width: '20%', padding: 4 },
  cell: { minHeight: 48, alignItems: 'center', justifyContent: 'center', gap: 3, borderRadius: radius.field, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  cellAnswered: { backgroundColor: color.primaryTint },
  cellFlagged: { borderColor: color.rust, borderWidth: 1.5 },
  cellCurrent: { backgroundColor: color.primary, borderColor: color.primary },
  number: { fontFamily: font.monoStrong, fontSize: 15, color: color.ink },
  numberCurrent: { color: color.onPrimary },
});
