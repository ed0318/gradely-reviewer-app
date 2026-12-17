import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { StepperField } from '@/features/points/components/StepperField';
import { color, font } from '@/theme/theme';
import { TEMPLATE_EXAM_WORDS } from '../examWords';
import type { TemplateExamBounds } from '../templateExamCount';

type Props = {
  /** The count typed or stepped to; 0 while the box is empty. */
  count: number;
  bounds: TemplateExamBounds;
  hasError: boolean;
  onType: (text: string) => void;
  onStep: (direction: 1 | -1) => void;
};

/** NUMBER OF QUESTIONS: the stepper with its range beside it. A topic too small to pick from shows "All N questions" instead. */
export function TemplateExamCountField({ count, bounds, hasError, onType, onStep }: Props) {
  if (bounds.isAll) {
    return (
      <View style={styles.root}>
        <Text style={styles.label}>{TEMPLATE_EXAM_WORDS.countLabel}</Text>
        <Text style={styles.range}>{TEMPLATE_EXAM_WORDS.allQuestions(bounds.max)}</Text>
      </View>
    );
  }
  return (
    <View style={styles.root}>
      <Text style={styles.label}>{TEMPLATE_EXAM_WORDS.countLabel}</Text>
      <View style={styles.row}>
        <StepperField
          value={count === 0 ? '' : String(count)}
          onChangeText={onType}
          onStep={onStep}
          fewerLabel={TEMPLATE_EXAM_WORDS.fewerLabel}
          moreLabel={TEMPLATE_EXAM_WORDS.moreLabel}
          inputLabel={TEMPLATE_EXAM_WORDS.inputLabel}
          maxLength={3}
          isFewerDisabled={count <= bounds.min}
          isMoreDisabled={count >= bounds.max}
          hasError={hasError}
        />
        <Text style={styles.range}>{TEMPLATE_EXAM_WORDS.range(bounds.min, bounds.max)}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  range: { flexShrink: 1, fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
