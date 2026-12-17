import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, space } from '@/theme/theme';
import type { TemplateItem } from '../templateTypes';

type Props = { item: TemplateItem; number: number };

const LETTERS = 'ABCD';

/** What a row shows under the question: each choice (the right one marked), or the answer of a true or false. */
function listAnswers(item: TemplateItem): Array<{ letter: string; text: string; isCorrect: boolean }> {
  if (item.type === 'truefalse') {
    return [
      { letter: 'T', text: 'True', isCorrect: item.answerIsTrue === true },
      { letter: 'F', text: 'False', isCorrect: item.answerIsTrue !== true },
    ];
  }
  return (item.choices ?? []).map((choice, index) => ({ letter: LETTERS[index] ?? '', text: choice.text, isCorrect: choice.isCorrect }));
}

/** One template question, read only: its choices under it and the right one marked with a tick and "Correct". */
export const TemplatePreviewRow = memo(function TemplatePreviewRow({ item, number }: Props) {
  const answers = listAnswers(item);
  const spoken = answers.map((answer) => `${answer.letter}, ${answer.text}${answer.isCorrect ? ', correct' : ''}`).join('. ');
  return (
    <View style={styles.row} accessible accessibilityLabel={`Question ${number}: ${item.question}. ${spoken}`}>
      <Text style={styles.number}>{number}</Text>
      <View style={styles.body}>
        <Text style={styles.text}>{item.question}</Text>
        {answers.map((answer) => (
          <View key={answer.letter} style={styles.choice}>
            <Text style={[styles.letter, answer.isCorrect && styles.correct]}>{answer.letter}</Text>
            <Text style={[styles.choiceText, answer.isCorrect && styles.correct]}>{answer.text}</Text>
            {answer.isCorrect && (
              <View style={styles.mark}>
                <Icon name="check" size={14} color={color.ok} />
                <Text style={styles.markLabel}>Correct</Text>
              </View>
            )}
          </View>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 12, paddingHorizontal: space.gutter, paddingVertical: 14, backgroundColor: color.surface, borderBottomWidth: 1, borderBottomColor: color.rule },
  number: { width: 28, fontFamily: font.monoStrong, fontSize: 13, color: color.inkMuted, paddingTop: 2 },
  body: { flex: 1, minWidth: 0, gap: 8 },
  text: { fontFamily: font.uiRegular, fontSize: 15, lineHeight: 21, color: color.ink },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  letter: { width: 18, fontFamily: font.monoStrong, fontSize: 13, color: color.inkMuted },
  choiceText: { flex: 1, fontFamily: font.mono, fontSize: 14, color: color.ink },
  correct: { fontFamily: font.rowTitle, color: color.ok },
  mark: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  markLabel: { fontFamily: font.eyebrow, fontSize: 12, color: color.ok },
});
