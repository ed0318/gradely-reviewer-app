import { openDatabase } from '@/db/client';
import { listQuestionContentKeysInTopic } from '@/db/repositories/questionContents';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/**
 * The content key of every question a topic holds, for the picker. Under the questions root, so an edit, a delete, an Undo or an import
 * marks it stale; it is read again on every mount, and nothing else keeps a copy. SQLite only: works with no network.
 */
export const topicQuestionKeysKey = (topicId: string) => [QUERY_ROOTS.questions, 'contentKeys', { topicId }] as const satisfies QueryKey;

export async function readTopicQuestionKeys(topicId: string): Promise<string[]> {
  try {
    return await listQuestionContentKeysInTopic(await openDatabase(), topicId);
  } catch (error) {
    console.warn('[reviewer] topic question contents not read', error);
    throw error;
  }
}
