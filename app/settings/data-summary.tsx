import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { DataSummaryCards } from '@/features/dataSummary/components/DataSummaryCards';
import { DataSummarySkeleton } from '@/features/dataSummary/components/DataSummarySkeleton';
import { formatDatabaseSize } from '@/features/dataSummary/dataSummaryView';
import { useDataSummary } from '@/features/dataSummary/hooks/useDataSummary';
import { space } from '@/theme/theme';

/**
 * Settings → Your data → Data summary: what is saved on this phone, counted by the database. Read only, and it reads
 * SQLite alone, so it opens with no signal.
 */
export default function DataSummaryScreen() {
  const { summary, isLoading, hasFailed, retry } = useDataSummary();
  const eyebrow = summary ? `ON THIS PHONE · ~${formatDatabaseSize(summary.databaseBytes)}` : 'ON THIS PHONE';

  return (
    <Screen>
      <PushedScreenHeader backLabel="Settings" eyebrow={eyebrow} title="Data summary" />
      {hasFailed ? (
        <View style={styles.fill}>
          <EmptyStateWithAction icon="error" title="Could not read your data" subtitle="Something went wrong reading this phone." actionLabel="Try again" onAction={retry} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {isLoading || !summary ? <DataSummarySkeleton /> : <DataSummaryCards summary={summary} />}
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
});
