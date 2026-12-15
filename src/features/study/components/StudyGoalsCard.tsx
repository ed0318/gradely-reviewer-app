import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Note } from '@/components/Note';
import type { StudyCardView } from '../studyCardView';
import { StudyCountdownRow } from './StudyCountdownRow';
import { StudyGoalProgress } from './StudyGoalProgress';

type Props = {
  /** Null when no goal or date is set: the card then holds only `children`. */
  view: StudyCardView | null;
  onEditDate: () => void;
  onClearDate: () => void;
  /** More rows inside the same card, under a divider (Progress's "Set a daily goal"). */
  children?: React.ReactNode;
};

/**
 * Home's Study goals card. The status is read-only and read aloud as one
 * element; a passed exam date is a note beside it with its own Edit and Clear,
 * which are separate buttons for a screen reader.
 */
export function StudyGoalsCard({ view, onEditDate, onClearDate, children }: Props) {
  const exam = view?.exam ?? null;
  const goal = view?.goal ?? null;
  const countdown = exam && exam.kind !== 'passed' ? exam : null;
  // Children that all drew nothing ([false, false]) are no rows: no divider under the status for them.
  const hasChildren = React.Children.toArray(children).length > 0;
  return (
    <Card>
      {exam?.kind === 'passed' && (
        <Note
          tone="neutral"
          icon="event"
          text={exam.text}
          style={styles.note}
          actions={[
            { label: 'Edit', onPress: onEditDate, accessibilityLabel: 'Edit exam date' },
            { label: 'Clear', onPress: onClearDate, accessibilityLabel: 'Clear exam date' },
          ]}
        />
      )}
      {view?.accessibilityLabel != null && (
        <View accessible accessibilityLabel={view.accessibilityLabel}>
          {countdown && <StudyCountdownRow view={countdown} />}
          {countdown && goal && <Divider />}
          {goal && <StudyGoalProgress view={goal} />}
        </View>
      )}
      {view && hasChildren && <Divider />}
      {children}
    </Card>
  );
}

const styles = StyleSheet.create({
  note: { margin: 10 },
});
