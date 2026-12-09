import React from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { Screen } from '@/components/Screen';
import { ImportQuestionsContent } from '@/features/questionImport/components/ImportQuestionsContent';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { color } from '@/theme/theme';

/** Adds questions to a topic from a spreadsheet. Waits for the topic, then hands over to the import screen. */
export default function ImportQuestionsScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const summary = useTopicSummary(id);
  const { state } = summary;

  if (state.status === 'ready') return <ImportQuestionsContent topicId={id} topicTitle={state.topic.title} />;

  return (
    <Screen>
      <BackBar label="Topic" />
      {state.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
      {state.status === 'missing' && <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />}
      {state.status === 'error' && (
        <EmptyStateWithAction icon="error" title="Couldn't open the topic" subtitle="Something went wrong reading it from this phone." actionLabel="Try again" onAction={summary.retry} />
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
});
