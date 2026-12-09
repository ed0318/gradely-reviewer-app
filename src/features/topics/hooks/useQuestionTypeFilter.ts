import { useCallback, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { QUESTIONS_FILL_PAGE_SIZE, type TopicQuestionsState, type LoadMoreResult } from '@/features/questions/hooks/useTopicQuestions';
import type { FilterMenuOption } from '@/components/FilterMenuButton';
import { describeFilterAnnouncement, describeFilterChoice, describeFilterOption } from '../topicFilterMessages';
import {
  QUESTION_TYPE_FILTERS,
  countForFilter,
  describeNarrowedCount,
  filterRowsByType,
  isFilterLoaded,
  type QuestionTypeFilter,
} from '../questionTypeFilter';

type FilterableQuestions = Pick<TopicQuestionsState, 'status' | 'rows' | 'counts' | 'totalCount' | 'hasMore'> & { loadMore: (pageSize?: number) => Promise<LoadMoreResult> };

/**
 * The topic screen's question-type filter. The rows it derives are the loaded rows of the chosen type.
 * The questions load a page at a time in section order, so with a type chosen it keeps calling
 * `loadMore` (60 questions a read, not the 10 of a scroll) until every question of that type is loaded (the count says how many to expect), one
 * page at a time, and stops on a page that fails. The choice lives as long as the screen does.
 */
export function useQuestionTypeFilter(questions: FilterableQuestions, search: string) {
  const { status, rows, counts, totalCount, hasMore, loadMore } = questions;
  const [filter, setFilter] = useState<QuestionTypeFilter>('all');
  const [failedKey, setFailedKey] = useState<string | null>(null);

  const filteredRows = useMemo(() => filterRowsByType(rows, filter), [rows, filter]);
  const isLoaded = isFilterLoaded(rows, counts, filter);
  // A failure belongs to this filter, this search and this many loaded rows: any change starts the fill afresh.
  const fillKey = `${filter}|${search}|${rows.length}`;
  const hasFillFailed = filter !== 'all' && failedKey === fillKey;
  const shouldFill = filter !== 'all' && status === 'ready' && !isLoaded && hasMore && !hasFillFailed;

  useEffect(() => {
    if (!shouldFill) return undefined;
    let isActive = true;
    void loadMore(QUESTIONS_FILL_PAGE_SIZE).then((result) => {
      if (isActive && result === 'failed') setFailedKey(fillKey);
    });
    return () => {
      isActive = false;
    };
    // `counts` is a trigger: a re-read or a delete hands over a new object, and the fill looks again.
  }, [shouldFill, loadMore, fillKey, counts]);

  const options = useMemo<Array<FilterMenuOption<QuestionTypeFilter>>>(
    () =>
      QUESTION_TYPE_FILTERS.map((value) => {
        const count = countForFilter(counts, value);
        const label = describeFilterChoice(value);
        // All is always a way back; an empty type is dimmed unless it is the chosen one.
        return { value, label, count, accessibilityLabel: describeFilterOption(label, count), isDisabled: value !== 'all' && value !== filter && count === 0 };
      }),
    [counts, filter],
  );

  /** The student's choice: set, and said aloud (the count line is not drawn at All with no search). */
  const chooseFilter = useCallback(
    (next: QuestionTypeFilter) => {
      setFilter(next);
      AccessibilityInfo.announceForAccessibility(describeFilterAnnouncement(next, countForFilter(counts, next)));
    },
    [counts],
  );

  const resetFilter = useCallback(() => setFilter('all'), []);
  const retryFill = useCallback(() => setFailedKey(null), []);

  return {
    filter,
    chooseFilter,
    resetFilter,
    rows: filteredRows,
    options,
    isFilling: shouldFill,
    hasFillFailed,
    retryFill,
    /** Off until the first read is done, and in an empty topic (unless a type is still chosen: All is the way back). */
    isFilterDisabled: status !== 'ready' || (totalCount === 0 && filter === 'all'),
    countText: describeNarrowedCount({ shown: countForFilter(counts, filter), total: totalCount, filter }),
  };
}
