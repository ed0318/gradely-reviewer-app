import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { Icon } from '@/components/Icon';
import { TourTarget } from '@/features/tour/TourTarget';
import { color, space } from '@/theme/theme';
import { EMPTY_TOPIC } from '../emptyTopicMessages';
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
  /** Import from templates; undefined for level Other, which has none, so the button is left out. */
  onImportTemplates: (() => void) | undefined;
  /** Write a question: the same action as the add button. */
  onWrite: () => void;
  isWriting: boolean;
};

/** What the question list says when no row shows: reading, a read that failed, a type still arriving, no match, or an empty topic. */
export function TopicListEmpty({ status, filter, isFilling, hasFillFailed, isSearching, totalCount, onRetryRead, onRetryFill, onShowAllTypes, onImport, onImportTemplates, onWrite, isWriting }: Props) {
  if (status === 'loading') return <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />;
  if (status === 'error') return <TopicReadError onRetry={onRetryRead} />;
  if (filter !== 'all') {
    if (hasFillFailed) return <TopicReadError onRetry={onRetryFill} />;
    if (isFilling) return <TopicFillSpinner text={describeFillLoading(filter)} />;
    if (totalCount > 0) {
      return (
        <>
          <EmptyState inline icon="topics" title={describeFilterEmptyTitle(filter)} subtitle={isSearching ? FILTER_EMPTY_BODY_SEARCH : FILTER_EMPTY_BODY} />
          <Button label={FILTER_EMPTY_ACTION} variant="outline" onPress={onShowAllTypes} style={styles.action} />
        </>
      );
    }
  }
  // An empty topic has no search field to clear, so a search left typed is ignored: the empty layout shows.
  if (isSearching && totalCount > 0) return <EmptyState inline icon="search" title="No matches" subtitle="No question in this topic matches that search." />;
  return (
    <>
      <EmptyState inline icon="topics" title={EMPTY_TOPIC.title} subtitle={onImportTemplates ? EMPTY_TOPIC.subtitle : EMPTY_TOPIC.subtitleWithoutTemplates} />
      <TourTarget id="topic.writeQuestion" style={styles.firstAction}>
        <Button
          label={EMPTY_TOPIC.write.label}
          onPress={onWrite}
          isBusy={isWriting}
          accessibilityHint={EMPTY_TOPIC.write.hint}
          leading={<Icon name="add" size={18} color={color.onPrimary} />}
        />
      </TourTarget>
      {onImportTemplates && (
        <View style={styles.secondAction}>
          <Button label={EMPTY_TOPIC.importTemplates.label} variant="outline" onPress={onImportTemplates} accessibilityHint={EMPTY_TOPIC.importTemplates.hint} />
        </View>
      )}
      <TourTarget id="topic.importExcel" style={styles.secondAction}>
        <Button label={EMPTY_TOPIC.import.label} variant="outline" onPress={onImport} accessibilityHint={EMPTY_TOPIC.import.hint} />
      </TourTarget>
    </>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  action: { marginHorizontal: space.gutter, marginTop: 8 },
  secondAction: { marginHorizontal: space.gutter, marginTop: 10 },
  firstAction: { marginHorizontal: space.gutter, marginTop: 4 },
});
