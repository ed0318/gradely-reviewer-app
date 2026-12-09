import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Eyebrow } from '@/components/Eyebrow';
import { ProgressStats } from '@/features/progress/components/ProgressStats';
import { ScoreChart } from '@/features/progress/components/ScoreChart';
import { color } from '@/theme/theme';
import { EXAM_DETAIL } from '../examDetailText';
import type { ExamScores } from '../hooks/useExamDetail';

/** SCORES: best, average and tries, and the last six scores. Its own read can fail without taking the rest of the screen with it. */
export function ExamScoresSection({ scores, onRetry }: { scores: ExamScores; onRetry: () => void }) {
  return (
    <>
      <Eyebrow label={EXAM_DETAIL.scores} />
      {scores.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading scores" />}
      {scores.status === 'error' && (
        <View style={styles.message}>
          <EmptyState inline icon="error" title={EXAM_DETAIL.scoresErrorTitle} subtitle={EXAM_DETAIL.scoresErrorBody} />
          <Button label={EXAM_DETAIL.retry} variant="outline" onPress={onRetry} />
        </View>
      )}
      {scores.status === 'ready' && (
        <>
          <ProgressStats stats={scores.summary.stats} />
          <ScoreChart inputs={scores.summary.chart} tries={scores.summary.stats.tries} />
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginVertical: 32 },
  message: { gap: 12 },
});
