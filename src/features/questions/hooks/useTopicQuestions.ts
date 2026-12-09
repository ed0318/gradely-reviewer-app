import { useCallback, useRef, useState } from 'react';
import type { TopicQuestion } from '@/db/records';
import type { NumberedQuestion } from '@/db/repositories/questionList';
import { addToCount, canRestoreAmongLoaded, insertRowAndRenumber, removeRowAndRenumber } from '../questionListRows';
import { FIRST_LOAD, type TopicQuestionsState } from './topicQuestionsState';
import { useQuestionPageReads } from './useQuestionPageReads';

export { QUESTIONS_FILL_PAGE_SIZE, QUESTIONS_PAGE_SIZE, type LoadMoreResult, type TopicQuestionsState } from './topicQuestionsState';

/**
 * A topic's questions for the topic screen: a page at a time in section order,
 * filtered by `search`, with each section's count. Re-read when the screen
 * comes back into view (after the editor) and when topics change elsewhere.
 * A delete or an Undo changes the loaded rows in place instead of re-reading, and drops a page still being read.
 */
export function useTopicQuestions(topicId: string, search: string) {
  const [state, setState] = useState<TopicQuestionsState>(FIRST_LOAD);
  const [attempt, setAttempt] = useState(0);
  const loadedCountRef = useRef(0);

  const commit = useCallback((next: TopicQuestionsState) => {
    loadedCountRef.current = next.rows.length;
    setState(next);
  }, []);

  const { loadMore, dropPageInFlight } = useQuestionPageReads({ topicId, search, attempt, state, commit, loadedCountRef });

  const retry = useCallback(() => {
    commit(FIRST_LOAD);
    setAttempt((count) => count + 1);
  }, [commit]);

  /** A question was deleted: drop its row and renumber, no re-read. */
  const applyRemoved = useCallback(
    (question: TopicQuestion) => {
      dropPageInFlight();
      setState((previous) => {
        const rows = removeRowAndRenumber(previous.rows, question.id);
        loadedCountRef.current = rows.length;
        return { ...previous, rows, counts: addToCount(previous.counts, question.type, -1), totalCount: Math.max(0, previous.totalCount - 1) };
      });
    },
    [dropPageInFlight],
  );

  /** Undo: put the row back in its place, or, when that is past the loaded rows, leave it for the next page to bring. */
  const applyRestored = useCallback(
    (restored: NumberedQuestion) => {
      dropPageInFlight();
      setState((previous) => {
        const isLoaded = canRestoreAmongLoaded(previous.rows, restored.number, previous.hasMore);
        const rows = isLoaded ? insertRowAndRenumber(previous.rows, restored) : previous.rows;
        loadedCountRef.current = rows.length;
        return {
          ...previous,
          rows,
          counts: addToCount(previous.counts, restored.question.type, 1),
          totalCount: previous.totalCount + 1,
          hasMore: isLoaded ? previous.hasMore : true,
        };
      });
    },
    [dropPageInFlight],
  );

  return { ...state, loadMore, retry, applyRemoved, applyRestored };
}
