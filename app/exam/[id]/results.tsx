import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { Screen } from '@/components/Screen';
import { ChargeSheets } from '@/features/exams/components/ChargeSheets';
import { CheckingAnswers } from '@/features/exams/components/CheckingAnswers';
import { ConfettiBurst } from '@/features/exams/components/ConfettiBurst';
import { ResultsFooter } from '@/features/exams/components/ResultsFooter';
import { ResultsHeader } from '@/features/exams/components/ResultsHeader';
import { ResultsList } from '@/features/exams/components/ResultsList';
import { SpendConfirmModal } from '@/features/exams/components/SpendConfirmModal';
import { useResults } from '@/features/exams/hooks/useResults';
import { useResultsCelebration } from '@/features/exams/hooks/useResultsCelebration';
import { TourTarget } from '@/features/tour/TourTarget';
import { color } from '@/theme/theme';

/**
 * Results (mockup 7). `id` is the attempt's id. Reads only this attempt, from the phone, so it works offline.
 * `justFinished=1` (set by Submit) adds the checking moment and the pass celebration; opened from history it has neither.
 */
export default function ResultsScreen() {
  const { id, justFinished } = useLocalSearchParams<{ id: string; justFinished?: string }>();
  const results = useResults(id);
  const { state, markEssay, flow, confirmation } = results;
  const celebration = useResultsCelebration(justFinished === '1', results.summary);

  if (celebration.isChecking) {
    return (
      <Screen>
        <CheckingAnswers />
      </Screen>
    );
  }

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
      />
      <ResultsList
        topicId={state.exam.topicId}
        items={results.items}
        reviewCount={results.reviewCount}
        totalCount={results.totalCount}
        showAll={results.showAll}
        onToggleShowAll={results.toggleShowAll}
        onMark={markEssay}
      />
      <TourTarget id="results.retake">
        <ResultsFooter options={results.retakeOptions} isBusy={flow.isBusy} busyMode={results.busyMode} onRetake={results.retake} />
      </TourTarget>
      <SpendConfirmModal request={confirmation.request} onCancel={confirmation.cancel} onConfirm={confirmation.confirm} />
      <ChargeSheets flow={flow} onKeepOffline={flow.dismiss} />
      {celebration.isConfettiShown && <ConfettiBurst />}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
});
