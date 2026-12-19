import React from 'react';
import { Text, View } from 'react-native';
import { Card } from '@/components/Card';
import type { AttemptQuestion } from '@/db/records';
import { readingStyle } from '../examReadingStyle';
import { ChoiceAnswer } from './ChoiceAnswer';
import { TrueFalseAnswer } from './TrueFalseAnswer';
import { TypedAnswer } from './TypedAnswer';

type Props = {
  question: AttemptQuestion;
  given: string | null;
  onChoose: (value: string) => void;
  onType: (text: string) => void;
};

/** One question on its own white card and the control for its type below it. Keyed by the question, so a typed box never carries over to the next one. */
export function QuestionView({ question, given, onChoose, onType }: Props) {
  return (
    <View style={readingStyle.root}>
      <Card style={readingStyle.card}>
        <Text style={readingStyle.question} accessibilityRole="header">
          {question.question}
        </Text>
      </Card>
      {question.type === 'multiple' && <ChoiceAnswer choices={question.choices ?? []} selected={given} onChoose={onChoose} />}
      {question.type === 'truefalse' && <TrueFalseAnswer selected={given} onChoose={onChoose} />}
      {(question.type === 'identification' || question.type === 'essay') && <TypedAnswer value={given ?? ''} isEssay={question.type === 'essay'} onChangeText={onType} />}
    </View>
  );
}
