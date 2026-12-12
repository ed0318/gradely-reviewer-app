import { useCallback } from 'react';
import type { TopicQuestion } from '@/db/records';
import type { NumberedQuestion } from '@/db/repositories/questionList';
import { updateQueryData } from '@/lib/query/queryInvalidation';
import { questionRemovedFromFeed, questionRestoredToFeed } from '../cache';
import { questionsListKey, type QuestionFeed } from '../queries';
import { useQuestionPageReads } from './useQuestionPageReads';

export { QUESTIONS_FILL_PAGE_SIZE, QUESTIONS_PAGE_SIZE, type LoadMoreResult, type TopicQuestionsState } from './topicQuestionsState';

/**
 * A topic's questions for the topic screen: a page at a time in section order,
 * filtered by `search`, with each section's count. Read when the screen opens; the editor's saves,
 * adds and moves reach it in place or mark it stale, so coming back from the editor reads nothing
 * unless a save said it must. A delete or an Undo changes the loaded rows in place instead of
 * re-reading, and a page still being read for the old rows is dropped.
 */
export function useTopicQuestions(topicId: string, search: string) {
  const { state, loadMore, retry } = useQuestionPageReads({ topicId, search });

  /** A question was deleted: drop its row and renumber, no re-read. */
  const applyRemoved = useCallback(
    (question: TopicQuestion) => updateQueryData<QuestionFeed>(questionsListKey(topicId, search), questionRemovedFromFeed(question)),
    [topicId, search],
  );

  /** Undo: put the row back in its place, or, when that is past the loaded rows, leave it for the next page to bring. */
  const applyRestored = useCallback(
    (restored: NumberedQuestion) => updateQueryData<QuestionFeed>(questionsListKey(topicId, search), questionRestoredToFeed(restored)),
    [topicId, search],
  );

  return { ...state, loadMore, retry, applyRemoved, applyRestored };
}
