import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { QuestionType } from '@/db/records';
import { Button } from '@/components/Button';
import { Note } from '@/components/Note';
import { TourTarget } from '@/features/tour/TourTarget';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { space } from '@/theme/theme';
import { NEXT_QUESTION_ERROR, NEXT_QUESTION_TYPE_WORDS } from '../nextQuestionPlan';

type Props = {
  type: QuestionType;
  /** Next question is working (saving, then adding): it shows busy and Done waits. */
  isAdding: boolean;
  /** Done is saving: it shows busy and Next question waits. */
  isFinishing?: boolean;
  hasFailed: boolean;
  /** What the danger note says; the add-failed words when left out. */
  errorText?: string | null;
  onDone: () => void;
  onNext: () => void;
};

/** The editor's pinned footer: Done (back to the topic) beside Next question (a new one of the same type). At large text the pair stacks with Next question on top. */
export function QuestionEditorFooter({ type, isAdding, isFinishing = false, hasFailed, errorText, onDone, onNext }: Props) {
  const isLargeText = useIsLargeText();
  const isWorking = isAdding || isFinishing;
  return (
    <View style={styles.footer}>
      {hasFailed && <Note tone="danger" icon="error" text={errorText ?? NEXT_QUESTION_ERROR} />}
      <View style={[styles.row, isLargeText && styles.stacked]}>
        <Button
          label="Done"
          variant="outline"
          onPress={onDone}
          isBusy={isFinishing}
          isDisabled={isWorking}
          accessibilityHint="Saves this question and goes back to the topic"
          style={!isLargeText && styles.button}
        />
        <TourTarget id="question.next" style={!isLargeText && styles.button}>
          <Button
            label="Next question"
            onPress={onNext}
            isBusy={isAdding}
            isDisabled={isFinishing}
            accessibilityHint={`Saves this one and opens a new ${NEXT_QUESTION_TYPE_WORDS[type]} question`}
          />
        </TourTarget>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom, gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  stacked: { flexDirection: 'column-reverse' },
  button: { flex: 1 },
});
