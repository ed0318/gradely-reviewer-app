import type { SQLiteDatabase } from 'expo-sqlite';
import { findTopicRoomLeft } from '@/lib/pointUnits';
import { pickNewQuestions } from '@/lib/questionContentKey';
import type { TopicQuestion } from '../records';
import { listQuestionContentKeysInTopic } from './questionContents';
import { appendQuestionsBySection, type ImportResult } from './questionImport';
import { touchTopic } from './topics';

/**
 * Template questions copied into a topic the person already has. All the SQL of "Import from templates" is here. An imported
 * question is stored exactly like one typed by hand (no template id): "already in this topic" is decided by content, with
 * `buildQuestionContentKey` (type, wording and, for multiple choice, the choice texts), whatever way the question got there.
 */

/** A bundled question as a stored one: fresh ids, and nothing that says it came from a template. */
export type TemplateQuestionDraft = TopicQuestion;

/**
 * Adds the drafts to the end of their sections in one transaction, all or none. The topic's contents are read again inside
 * it, because the list the caller ticked from may be older than an edit, a delete or another import: a draft whose content is
 * already held, or repeated in the drafts, is skipped, and `count` says how many were really added. The topic is touched once, and
 * only when something was added. A topic that is gone writes nothing and answers `missing`. The topic holds at most `MAX_TOPIC_QUESTIONS`,
 * counted again inside the transaction: with no room, or with more new questions than room (the topic filled since the student ticked),
 * nothing is written and the answer is `full`, so what was ticked is never added in part. No section directions are written.
 */
export async function insertTemplateQuestions(
  database: SQLiteDatabase,
  topicId: string,
  drafts: readonly TemplateQuestionDraft[],
  now: number,
): Promise<ImportResult> {
  let result: ImportResult = { status: 'missing' };
  await database.withTransactionAsync(async () => {
    const topic = await database.getFirstAsync<{ id: string }>('SELECT id FROM topics WHERE id = ?', topicId);
    if (!topic) return;

    const heldKeys = await listQuestionContentKeysInTopic(database, topicId);
    const { fresh } = pickNewQuestions(drafts, new Set(heldKeys));
    const roomLeft = findTopicRoomLeft(heldKeys.length);
    if (roomLeft === 0 || fresh.length > roomLeft) {
      result = { status: 'full' };
      return;
    }
    if (fresh.length > 0) {
      await appendQuestionsBySection(database, topicId, fresh);
      await touchTopic(database, topicId, now);
    }
    result = { status: 'imported', count: fresh.length };
  });
  return result;
}
