import React from 'react';
import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { TourTarget } from '@/features/tour/TourTarget';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color } from '@/theme/theme';
import { RESULTS_NEXT_STEP_WORDS as WORDS } from '../resultsNextStepText';

const openFlashcards = (topicId: string) => router.push({ pathname: '/topic/[id]/flashcards', params: { id: topicId, from: 'results' } });
// Progress is a tab: navigate, so it is not stacked, and it re-reads on focus so the attempt just finished is its newest bar.
const openProgress = (topicId: string) => router.navigate({ pathname: '/(tabs)/progress', params: { topicId } });

/**
 * Under the score on Results: the two free next steps for the exam's topic, side by side as outline buttons (they stack,
 * full width, at large text). Nothing is drawn when the exam has no topic (it was deleted), so there is no gap.
 * The topic id comes with the attempt Results already reads, so this makes no query.
 */
export function ResultsNextStepRow({ topicId }: { topicId: string | null }) {
  const isLargeText = useIsLargeText();
  if (topicId === null) return null;
  return (
    <TourTarget id="results.next" style={styles.target}>
      <View style={[styles.row, isLargeText && styles.rowStacked]}>
        <Button
          label={WORDS.flashcards.label}
          variant="outline"
          onPress={() => openFlashcards(topicId)}
          accessibilityLabel={WORDS.flashcards.accessibilityLabel}
          accessibilityHint={WORDS.flashcards.hint}
          leading={<Icon name="gallery" size={18} color={color.primary} />}
          style={isLargeText ? undefined : styles.half}
        />
        <Button
          label={WORDS.progress.label}
          variant="outline"
          onPress={() => openProgress(topicId)}
          accessibilityLabel={WORDS.progress.accessibilityLabel}
          accessibilityHint={WORDS.progress.hint}
          leading={<Icon name="progress" size={18} color={color.primary} />}
          style={isLargeText ? undefined : styles.half}
        />
      </View>
    </TourTarget>
  );
}

const styles = StyleSheet.create({
  target: { paddingBottom: 12 },
  row: { flexDirection: 'row', gap: 10 },
  rowStacked: { flexDirection: 'column' },
  half: { flex: 1 },
});
