import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AnnouncedNote } from '@/components/AnnouncedNote';
import { Note } from '@/components/Note';
import { color, font } from '@/theme/theme';
import { EXAM_DETAIL, UNCONFIRMED_NOTE } from '../examDetailText';
import type { UnconfirmedAttempt } from '../examDetailView';
import { useUnconfirmedRemoval } from '../hooks/useUnconfirmedRemoval';

type Props = {
  attempt: UnconfirmedAttempt;
  onReload: () => void;
};

/**
 * An attempt's charge was never confirmed (the server holds its key with another request): a warn note that points
 * to the points history, with Remove. One per such attempt, latest or not. Nothing here can be started; the student
 * can make the exam again.
 */
export function ExamUnconfirmedCard({ attempt, onReload }: Props) {
  const removal = useUnconfirmedRemoval({ attemptId: attempt.attemptId, removesExam: attempt.removesExam, onReload });
  return (
    <View style={styles.root}>
      <Text style={styles.eyebrow}>{UNCONFIRMED_NOTE.eyebrow}</Text>
      <Note
        tone="warn"
        icon="error"
        text={`${UNCONFIRMED_NOTE.main} ${UNCONFIRMED_NOTE.sub}`}
        actions={[{ label: EXAM_DETAIL.removeUnconfirmed, accessibilityLabel: 'Remove this attempt', onPress: removal.askToRemove }]}
      />
      {removal.hasFailed && <AnnouncedNote icon="error" text={EXAM_DETAIL.removeUnconfirmedFailed} />}
      {removal.confirmModal}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 6 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.clay },
});
