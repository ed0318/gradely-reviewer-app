import React, { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { space } from '@/theme/theme';
import { useResultsReveal } from '../hooks/useResultsReveal';
import type { ResultItem } from '../resultItems';
import { ResultRow } from './ResultRow';
import { ResultsNextStepRow } from './ResultsNextStepRow';
import { ReviewListHeading } from './ReviewListHeading';

const keyOfItem = (item: ResultItem) => item.id;

type Props = {
  /** The exam's topic; null once it is deleted. */
  topicId: string | null;
  items: readonly ResultItem[];
  reviewCount: number;
  totalCount: number;
  showAll: boolean;
  onToggleShowAll: () => void;
  onMark: (questionId: string, isCorrect: boolean) => void;
};

/** The questions to look back at, ten first and ten more as the list is scrolled to its end. Numbers stay the exam's own (the 11th is still 11). */
export function ResultsList({ topicId, items, reviewCount, totalCount, showAll, onToggleShowAll, onMark }: Props) {
  const { visibleItems, revealMore } = useResultsReveal(items, showAll ? 'all' : 'review');
  const renderItem = useCallback(({ item }: { item: ResultItem }) => <ResultRow item={item} onMark={onMark} />, [onMark]);

  return (
    <FlashList
      data={visibleItems}
      renderItem={renderItem}
      keyExtractor={keyOfItem}
      contentContainerStyle={styles.list}
      ListHeaderComponent={
        <>
          <ResultsNextStepRow topicId={topicId} />
          <ReviewListHeading reviewCount={reviewCount} totalCount={totalCount} showAll={showAll} onToggle={onToggleShowAll} />
        </>
      }
      onEndReached={revealMore}
      onEndReachedThreshold={1.5}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: 16 },
});
