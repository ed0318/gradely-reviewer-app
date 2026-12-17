import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Note } from '@/components/Note';
import type { TopicQuestion } from '@/db/records';
import type { QuestionPlace } from '@/db/repositories/questionOrder';
import { color, font, radius, space } from '@/theme/theme';
import { LOCKED_WORDS } from '../lockedWords';
import { TYPE_LABEL, choiceLetter, describePoints } from '../questionRules';
import { fieldLabelStyle } from './LabeledField';
import { MoveButtons } from './MoveButtons';

type Props = { question: TopicQuestion; place: QuestionPlace | null; onMove: (direction: -1 | 1) => void };

/** What a locked question says, as plain text lines: choices with the right one named in words, never by color alone. */
function describeLockedAnswer(question: TopicQuestion): { label: string; lines: string[] } {
  switch (question.type) {
    case 'multiple':
      return {
        label: 'CHOICES',
        lines: question.choices.map((choice, index) => `${choiceLetter(index)}. ${choice.choiceText}${choice.isCorrect ? ` (${LOCKED_WORDS.correct.toLowerCase()})` : ''}`),
      };
    case 'truefalse':
      return { label: 'CORRECT ANSWER', lines: [question.answerIsTrue ? 'True' : 'False'] };
    case 'identification':
      return { label: 'CORRECT ANSWER', lines: [question.answer] };
    case 'essay':
      return { label: 'ANSWER GUIDE', lines: [question.answerGuide?.trim() || 'No guide'] };
  }
}

/**
 * A question from a template, read only: its type, points, wording and answer as plain text, a note saying why it cannot
 * be changed, and Move up / Move down (reordering stays allowed). No fields, no Delete, no save.
 */
export function LockedQuestionView({ question, place, onMove }: Props) {
  const answer = describeLockedAnswer(question);
  return (
    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
      <Note tone="neutral" icon="lock" text={LOCKED_WORDS.questionNote} />
      <Text style={styles.meta}>
        {TYPE_LABEL[question.type]} · {describePoints(question.point)}
      </Text>
      <View accessible accessibilityLabel={`Question: ${question.question}`}>
        <Text style={styles.label}>QUESTION</Text>
        <Text style={styles.box}>{question.question}</Text>
      </View>
      <View accessible accessibilityLabel={`${answer.label.toLowerCase()}: ${answer.lines.join(', ')}`}>
        <Text style={styles.label}>{answer.label}</Text>
        {answer.lines.map((line, index) => (
          <Text key={index} style={[styles.box, index > 0 && styles.next]}>
            {line}
          </Text>
        ))}
      </View>
      {place && <MoveButtons canMoveUp={place.indexInSection > 0} canMoveDown={place.indexInSection < place.sectionSize - 1} onMove={onMove} />}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 24, gap: 20 },
  meta: { fontFamily: font.eyebrow, fontSize: 13, color: color.inkMuted },
  label: fieldLabelStyle,
  box: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.rule,
    borderRadius: radius.field,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: font.uiRegular,
    fontSize: 15,
    lineHeight: 23,
    color: color.ink,
  },
  next: { marginTop: 8 },
});
