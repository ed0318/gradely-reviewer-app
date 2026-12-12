import React, { useCallback, useRef } from 'react';
import { StyleSheet } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useScrollToTop } from 'expo-router';
import { Card } from '@/components/Card';
import { SearchSortControls } from '@/components/SearchSortControls';
import type { ExamListItem } from '@/db/repositories/exams';
import { TourTarget } from '@/features/tour/TourTarget';
import { openExamDetail } from '@/features/examDetail/openExamDetail';
import { space } from '@/theme/theme';
import { EXAM_SORT_MENU_TITLE, EXAM_SORT_OPTIONS } from '../examListText';
import type { useExamsList } from '../hooks/useExamsList';
import { ExamListEmpty } from './ExamListEmpty';
import { ExamListFooter } from './ExamListFooter';
import { ExamListRow } from './ExamListRow';
import { ExamStatusSegments } from './ExamStatusSegments';

const keyOfExam = (exam: ExamListItem) => exam.id;

/** The search, the order, the status segments, the count line and the list of exams under them. */
export function ExamsListBody({ list }: { list: ReturnType<typeof useExamsList> }) {
  const listRef = useRef<FlashListRef<ExamListItem>>(null);
  // The tab bar emits `tabPress` on the tab already open: that scrolls back to the top.
  useScrollToTop(listRef);
  const { lastTakenById, setStatusFilter } = list;

  const renderExam = useCallback(
    ({ item, index }: { item: ExamListItem; index: number }) => {
      const card = (
        <Card style={styles.card}>
          <ExamListRow exam={item} takenAt={lastTakenById?.get(item.id) ?? null} onOpen={openExamDetail} />
        </Card>
      );
      // The tour points at the first exam (Show me for Take and retake).
      return index === 0 ? <TourTarget id="exams.firstRow">{card}</TourTarget> : card;
    },
    [lastTakenById],
  );
  const showAllExams = useCallback(() => setStatusFilter('all'), [setStatusFilter]);

  return (
    <>
      <SearchSortControls
        sort={list.sort}
        sortOptions={EXAM_SORT_OPTIONS}
        searchText={list.searchText}
        searchPlaceholder="Search exams"
        countText={list.countText}
        countSpokenText={list.countSpokenText}
        isCountAnnounced={list.isCountAnnounced}
        sortMenuTitle={EXAM_SORT_MENU_TITLE}
        onChangeSort={list.setSort}
        onChangeSearch={list.setSearchText}
        belowSearch={<ExamStatusSegments value={list.statusFilter} onChange={list.setStatusFilter} />}
      />
      <FlashList
        ref={listRef}
        data={list.exams}
        extraData={lastTakenById}
        renderItem={renderExam}
        keyExtractor={keyOfExam}
        onEndReached={list.loadMoreOnScroll}
        onEndReachedThreshold={1.5}
        // Filtering or sorting swaps the whole list: start at the top instead of holding the old first row in place.
        maintainVisibleContentPosition={{ disabled: true }}
        ListEmptyComponent={
          <ExamListEmpty
            statusFilter={list.statusFilter}
            searchTerm={list.searchTerm}
            isFilling={list.isFilling}
            hasFillFailed={list.hasFillFailed}
            onRetryFill={list.retryFill}
            onShowAll={showAllExams}
          />
        }
        ListFooterComponent={list.exams.length > 0 ? <ExamListFooter isFilling={list.isFilling || list.isLoadingMore} hasFillFailed={list.hasFillFailed} onRetry={list.retryFill} /> : null}
        contentContainerStyle={styles.listContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      />
    </>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingHorizontal: space.gutter, paddingBottom: 24 },
  card: { marginBottom: space.gap },
});
