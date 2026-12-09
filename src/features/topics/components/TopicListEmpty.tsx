import React from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { IMPORT_MENU } from '@/features/questionImport/importMessages';
import { color, space } from '@/theme/theme';
import type { QuestionTypeFilter } from '../questionTypeFilter';
import { FILTER_EMPTY_ACTION, FILTER_EMPTY_BODY, FILTER_EMPTY_BODY_SEARCH, describeFillLoading, describeFilterEmptyTitle } from '../topicFilterMessages';
import { TopicFillSpinner } from './TopicFillSpinner';
import { TopicReadError } from './TopicReadError';

type Props = {
  status: 'loading' | 'ready' | 'error';
  filter: QuestionTypeFilter;
  isFilling: boolean;
  hasFillFailed: boolean;
  isSearching: boolean;
  /** Every question in the topic, search or not. */
  totalCount: number;
  onRetryRead: () => void;
  onRetryFill: () => void;
  onShowAllTypes: () => void;
  onImport: () => void;
};

/** What the question list says when no row shows: reading, a read that failed, a type still arriving, no match, or an empty topic. */
export function TopicListEmpty({ status, filter, isFilling, hasFillFailed, isSearching, totalCount, onRetryRead, onRetryFill, onShowAllTypes, onImport }: Props) {
  if (status === 'loading') return <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />;
  if (status === 'error') return <TopicReadError onRetry={onRetryRead} />;
  if (filter !== 'all') {
    if (hasFillFailed) return <TopicReadError onRetry={onRetryFill} />;
    if (isFilling) return <TopicFillSpinner text={describeFillLoading(filter)} />;
    if (totalCount > 0 || isSearching) {
      return (
        <>
          <EmptyState inline icon="topics" title={describeFilterEmptyTitle(filter)} subtitle={isSearching ? FILTER_EMPTY_BODY_SEARCH : FILTER_EMPTY_BODY} />
          <Button label={FILTER_EMPTY_ACTION} variant="outline" onPress={onShowAllTypes} style={styles.action} />
        </>
      );
    }
  }
  if (isSearching) return <EmptyState inline icon="search" title="No matches" subtitle="No question in this topic matches that search." />;
  return (
    <>
      <EmptyState inline icon="topics" title="No questions yet" subtitle="Tap Add question to write the first one, or import them from Excel." />
      <Button label={IMPORT_MENU.label} variant="outline" onPress={onImport} style={styles.action} />
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  action: { marginHorizontal: space.gutter, marginTop: 8 },
});
