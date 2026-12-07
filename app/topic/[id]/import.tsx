import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Screen } from '@/components/Screen';
import { ImportQuestionsContent } from '@/features/questionImport/components/ImportQuestionsContent';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { color, space } from '@/theme/theme';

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
        <View style={styles.errorBlock}>
          <EmptyState icon="error" title="Couldn't open the topic" subtitle="Something went wrong reading it from this phone." />
          <Button label="Try again" variant="outline" onPress={summary.retry} style={styles.retry} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  retry: { marginHorizontal: space.gutter, marginTop: 8 },
  errorBlock: { flex: 1, justifyContent: 'center' },
});
