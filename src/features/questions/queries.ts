import { openDatabase } from '@/db/client';
import type { TopicQuestion } from '@/db/records';
import { countQuestionsByType, listQuestionsPage, type NumberedQuestion, type QuestionCounts } from '@/db/repositories/questionList';
import { getQuestionPlace, type QuestionPlace } from '@/db/repositories/questionOrder';
import { getQuestion } from '@/db/repositories/questions';
import { throwIfAbandoned } from '@/features/topics/queries';
import type { FeedData, QueryKey, QueryPrefix } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';
import { sumCounts } from './questionListRows';

/**
 * The question reads and their keys. Built only from repository and study-file reads, so they work with no
 * network (nothing here imports `src/api`). The key holds everything that decides the answer.
 */

/** What a question list's key holds: the topic and the search that narrowed it. The type filter is worked out on the rows, so it is not here. */
export type QuestionListParams = { topicId: string; search: string };

/** Every held question list, whatever its topic or search. */
export const QUESTIONS_LIST_PREFIX = [QUERY_ROOTS.questions, 'list'] as const satisfies QueryPrefix;
export const questionsListKey = (topicId: string, search: string) => [QUERY_ROOTS.questions, 'list', { topicId, search }] as const satisfies QueryKey;
export const questionDetailKey = (questionId: string) => [QUERY_ROOTS.questions, 'detail', { questionId }] as const satisfies QueryKey;
export const questionsFlashcardsKey = (topicId: string) => [QUERY_ROOTS.questions, 'flashcards', { topicId }] as const satisfies QueryKey;
/** Every held flashcard deck, for a save that does not know its topic. */
export const QUESTIONS_FLASHCARDS_PREFIX = [QUERY_ROOTS.questions, 'flashcards'] as const satisfies QueryPrefix;

/** The rows read so far, whether more follow, each section's count among the matches and the whole topic's size. */
export type QuestionFeed = FeedData<NumberedQuestion> & { counts: QuestionCounts; totalCount: number };

/** The first `limit` questions matching `search`, with the counts. A re-read passes every row held so the scroll position survives. */
export async function readQuestionFeed(topicId: string, search: string, limit: number, signal: AbortSignal): Promise<QuestionFeed> {
  const database = await openDatabase();
  throwIfAbandoned(signal);
  const isSearching = search.trim() !== '';
  const [rows, counts, allCounts] = await Promise.all([
    listQuestionsPage(database, topicId, { search, limit, offset: 0 }),
    countQuestionsByType(database, topicId, search),
    isSearching ? countQuestionsByType(database, topicId) : null,
  ]);
  return { rows, hasMore: rows.length === limit, counts, totalCount: sumCounts(allCounts ?? counts) };
}

/** The next page of a feed, from the rows already held. */
export async function readQuestionPage(topicId: string, search: string, offset: number, limit: number): Promise<NumberedQuestion[]> {
  return listQuestionsPage(await openDatabase(), topicId, { search, limit, offset });
}

/** The editor's question and where it sits. `question` is null for one that is gone. */
export type QuestionDetailRead = { question: TopicQuestion | null; place: QuestionPlace | null };

export async function readQuestionDetail(questionId: string, signal: AbortSignal): Promise<QuestionDetailRead> {
  const database = await openDatabase();
  const question = await getQuestion(database, questionId);
  throwIfAbandoned(signal);
  return { question, place: await getQuestionPlace(database, questionId) };
}

/** Where a question sits now, after a move or a change of type. */
export async function readQuestionPlace(questionId: string): Promise<QuestionPlace | null> {
  return getQuestionPlace(await openDatabase(), questionId);
}
