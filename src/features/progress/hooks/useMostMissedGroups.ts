import { useMemo } from 'react';
import { groupMostMissedByRetake, type MostMissedGroup } from '../mostMissedGroups';
import { MOST_MISSED_PAGE_SIZE, describePaging } from '@/lib/paging';
import type { MostMissedQuestion } from '../weakSpots';

/**
 * The ranked questions, one page at a time and grouped by exam within the page, with the
 * page's paging, how many exams the whole list spans, and the first group of the whole
 * list, which the summary's retake button offers whatever page is showing.
 */
export function useMostMissedGroups(questions: readonly MostMissedQuestion[], requestedPageIndex: number) {
  return useMemo(() => {
    const paging = describePaging(questions.length, requestedPageIndex, MOST_MISSED_PAGE_SIZE);
    const pageQuestions = questions.slice(paging.offset, paging.offset + MOST_MISSED_PAGE_SIZE);
    const allGroups = groupMostMissedByRetake(questions);
    return {
      paging,
      shownGroups: groupMostMissedByRetake(pageQuestions),
      examCount: allGroups.length,
      firstGroup: allGroups[0] as MostMissedGroup | undefined,
    };
  }, [questions, requestedPageIndex]);
}
