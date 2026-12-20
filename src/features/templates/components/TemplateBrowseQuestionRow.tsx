import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CardSlice } from '@/components/CardSlice';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';
import type { TemplateBrowseChoiceRow } from '../templateBrowseRows';
import { describeQuestionLabel, describeTrueFalseAnswer, describeTrueFalseParts } from '../templateBrowseWords';
import { TemplateBrowseChoice } from './TemplateBrowseChoice';

type Props = { number: number; text: string; type: 'multiple' | 'truefalse'; choices: readonly TemplateBrowseChoiceRow[]; answerIsTrue: boolean | null; isFirst: boolean; isLast: boolean };

/** One question under an open set: the full text, then its four choices or the true/false answer. Nothing to tap. */
export const TemplateBrowseQuestionRow = React.memo(function TemplateBrowseQuestionRow({ number, text, type, choices, answerIsTrue, isFirst, isLast }: Props) {
  return (
    <CardSlice isFirst={isFirst} isLast={isLast}>
      <View style={styles.row}>
        <Text style={styles.question} accessibilityLabel={describeQuestionLabel(number, text)}>{`${number}. ${text}`}</Text>
        <View style={styles.answers}>
          {type === 'multiple' && choices.map((choice) => <TemplateBrowseChoice key={choice.letter} letter={choice.letter} text={choice.text} isCorrect={choice.isCorrect} />)}
          {type === 'truefalse' && answerIsTrue !== null && (
            <View style={styles.answerLine} accessible accessibilityLabel={describeTrueFalseAnswer(answerIsTrue)}>
              <Icon name="check" size={16} color={color.ok} />
              <Text style={styles.answer} importantForAccessibility="no">
                {describeTrueFalseParts(answerIsTrue).lead}
                <Text style={styles.value}>{describeTrueFalseParts(answerIsTrue).value}</Text>
              </Text>
            </View>
          )}
        </View>
      </View>
    </CardSlice>
  );
});

const styles = StyleSheet.create({
  row: { paddingVertical: 12, paddingLeft: 30, paddingRight: 18, backgroundColor: color.paper },
  question: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 19, color: color.ink },
  answers: { marginTop: 8, gap: 6 },
  answerLine: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  answer: { fontFamily: font.rowTitle, fontSize: 13, color: color.ok },
  value: { fontFamily: font.mono },
});
