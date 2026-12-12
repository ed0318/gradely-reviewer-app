import { openDatabase } from '@/db/client';
import { countQuestionsByTopic } from '@/db/repositories/questions';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** The flashcards entry's read, kept apart from `queries.ts` so the entry does not load the scores read. SQLite only. */

/**
 * How many questions the exam's topic holds, for the flashcards entry. It sits under the topic's flashcard deck key
 * (`questionsFlashcardsKey(topicId)`, written out here because `questions/queries.ts` pulls in the study files), not
 * under the exam: adding, removing or importing questions marks that deck stale, and the count must follow.
 */
export const flashcardCountKey = (topicId: string) => [QUERY_ROOTS.questions, 'flashcards', { topicId }, 'count'] as const satisfies QueryKey;

export async function readFlashcardCount(topicId: string): Promise<number> {
  try {
    return await countQuestionsByTopic(await openDatabase(), topicId);
  } catch (error) {
    console.warn('[reviewer] exam flashcard count not read', error);
    throw error;
  }
}
