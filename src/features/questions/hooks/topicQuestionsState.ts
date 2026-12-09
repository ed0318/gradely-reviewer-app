import { QUESTION_TYPES } from '@/db/records';
import type { NumberedQuestion, QuestionCounts } from '@/db/repositories/questionList';

/** Questions read for a scroll to the end of the list. */
export const QUESTIONS_PAGE_SIZE = 10;
/** Questions read at a time while a type filter is filling: fewer, bigger reads (a 500-question topic is 8). */
export const QUESTIONS_FILL_PAGE_SIZE = 60;

/**
 * What `loadMore` reports. `failed` is a page that could not be read, or a re-read that replaced it and
 * could not be read either (the next call tries again); `skipped` is a call that read nothing (nothing
 * more, not ready, or a re-read under way or done that replaced the rows it was reading for).
 */
export type LoadMoreResult = 'loaded' | 'failed' | 'skipped';

export type TopicQuestionsState = {
  status: 'loading' | 'ready' | 'error';
  rows: NumberedQuestion[];
  /** Per section, among the questions matching the search. */
  counts: QuestionCounts;
  /** Every question in the topic, search or not. */
  totalCount: number;
  hasMore: boolean;
};

const EMPTY_COUNTS = Object.fromEntries(QUESTION_TYPES.map((type) => [type, 0])) as QuestionCounts;
export const FIRST_LOAD: TopicQuestionsState = { status: 'loading', rows: [], counts: EMPTY_COUNTS, totalCount: 0, hasMore: false };
