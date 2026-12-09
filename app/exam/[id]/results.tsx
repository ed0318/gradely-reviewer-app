import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { AnnouncedNote } from '@/components/AnnouncedNote';
import { BackBar } from '@/components/BackBar';
import { ConfirmDeleteModal } from '@/components/ConfirmDeleteModal';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { Screen } from '@/components/Screen';
import { ChargeSheets } from '@/features/exams/components/ChargeSheets';
import { ResultsFooter } from '@/features/exams/components/ResultsFooter';
import { ResultsHeader } from '@/features/exams/components/ResultsHeader';
import { ResultsList } from '@/features/exams/components/ResultsList';
import { buildDeleteExamWarning } from '@/features/exams/deleteExamWarning';
import { EXAM_DETAIL } from '@/features/examDetail/examDetailText';
import { useResults } from '@/features/exams/hooks/useResults';
import { color, space } from '@/theme/theme';

/** Results (mockup 7). `id` is the attempt's id. Reads only this attempt, from the phone, so it works offline. */
export default function ResultsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const results = useResults(id);
  const { state, markEssay, flow } = results;

  if (state.status === 'loading') {
    return (
      <Screen>
        {/* The same header as this screen's error states, so the band is there while it loads. */}
        <BackBar label="Back" />
        <View style={styles.center}>
          <ActivityIndicator color={color.primary} accessibilityLabel="Loading results" />
        </View>
      </Screen>
    );
  }
  if (state.status !== 'ready' || !results.summary || !results.retakeOptions) {
    return (
      <Screen>
        <BackBar label="Back" />
        {state.status === 'error' ? (
          <EmptyStateWithAction icon="error" title="Couldn't read the results" subtitle="Something went wrong reading them from this phone." actionLabel="Try again" onAction={results.retry} />
        ) : (
          <EmptyState icon="exam" title="These results are gone" subtitle="The exam may have been deleted." />
        )}
      </Screen>
    );
  }

  const { summary } = results;
  const remark = summary.pendingCount > 0 ? 'mark your essays below' : results.isBest ? 'galing! best score so far' : null;
  const warning = buildDeleteExamWarning(state.attemptCount);

  return (
    <Screen>
      <ResultsHeader
        attemptNumber={state.attempt.attemptNumber}
        examName={state.exam.name}
        score={summary.score}
        totalPoints={summary.totalPoints}
        elapsedSeconds={state.attempt.elapsedSeconds}
        changeText={results.changeText}
        remark={remark}
        onDelete={() => results.setIsDeleteOpen(true)}
      />
      {results.hasDeleteFailed && (
        <View style={styles.deleteFailed}>
          <AnnouncedNote icon="error" text={EXAM_DETAIL.deleteFailed} />
        </View>
      )}
      <ResultsList
        items={results.items}
        reviewCount={results.reviewCount}
        totalCount={results.totalCount}
        showAll={results.showAll}
        onToggleShowAll={results.toggleShowAll}
        onMark={markEssay}
      />
      <ResultsFooter options={results.retakeOptions} isBusy={flow.isBusy} busyMode={results.busyMode} onRetake={results.retake} />
      <ChargeSheets flow={flow} onKeepOffline={flow.dismiss} />
      <ConfirmDeleteModal
        visible={results.isDeleteOpen}
        title={`Delete “${state.exam.name}”?`}
        cascadeItems={warning.cascadeItems}
        keepItems={warning.keepItems}
        confirmLabel="Delete exam"
        onCancel={() => results.setIsDeleteOpen(false)}
        onConfirm={() => void results.deleteExam()}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  deleteFailed: { paddingHorizontal: space.gutter, paddingTop: 12 },
});
