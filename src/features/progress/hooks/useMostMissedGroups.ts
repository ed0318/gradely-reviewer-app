import { useMemo } from 'react';
import { groupMostMissedBySourceAttempt } from '../mostMissedGroups';
import { MOST_MISSED_PAGE_SIZE, describePaging } from '@/lib/paging';
import type { MostMissedQuestion } from '../weakSpots';

/**
 * The ranked questions, one page at a time and grouped by exam within the page, with the
 * page's paging and how many exams the whole list spans.
 */
export function useMostMissedGroups(questions: readonly MostMissedQuestion[], requestedPageIndex: number) {
  return useMemo(() => {
    const paging = describePaging(questions.length, requestedPageIndex, MOST_MISSED_PAGE_SIZE);
    const pageQuestions = questions.slice(paging.offset, paging.offset + MOST_MISSED_PAGE_SIZE);
    return {
      paging,
      shownGroups: groupMostMissedBySourceAttempt(pageQuestions),
      examCount: groupMostMissedBySourceAttempt(questions).length,
    };
  }, [questions, requestedPageIndex]);
}
