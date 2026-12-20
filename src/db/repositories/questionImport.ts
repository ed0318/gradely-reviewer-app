import type { SQLiteDatabase } from 'expo-sqlite';
import { QUESTION_TYPES, type QuestionType, type TopicQuestion } from '../records';
import { findSectionEndOrder, makeRoomAt } from './questionOrder';
import { findTopicRoomLeft } from '@/lib/pointUnits';
import { pickNewQuestions } from '@/lib/questionContentKey';
import { listQuestionContentKeysInTopic } from './questionContents';
import { insertQuestionAndKeyRows } from './questions';
import { listSectionDirections, saveSectionDirection, touchTopic } from './topics';

/**
 * `missing`: the topic is gone (deleted, or erased by a hand-over), so nothing was written. `full`: the topic has no room for what
 * was asked (see each write), so nothing was written and the topic is not touched.
 */
export type ImportResult = { status: 'imported'; count: number } | { status: 'missing' } | { status: 'full' };

async function countQuestionsByType(database: SQLiteDatabase, topicId: string): Promise<Map<QuestionType, number>> {
  const rows = await database.getAllAsync<{ type: QuestionType; total: number }>(
    'SELECT type, COUNT(*) AS total FROM topic_questions WHERE topic_id = ? GROUP BY type',
    topicId,
  );
  return new Map(rows.map((row) => [row.type, row.total]));
}

/**
 * Puts the questions at the end of their own sections, keeping their given order within each type: each
 * section is shifted once to make room. Template and Excel questions alike store no template id. Run inside a transaction; it does not touch the topic.
 */
export async function appendQuestionsBySection<Question extends TopicQuestion>(
  database: SQLiteDatabase,
  topicId: string,
  questions: readonly Question[],
): Promise<void> {
  for (const type of QUESTION_TYPES) {
    const group = questions.filter((question) => question.type === type);
    if (group.length === 0) continue;
    const position = await findSectionEndOrder(database, topicId, type);
    await makeRoomAt(database, topicId, position, group.length);
    for (const [index, question] of group.entries()) {
      await insertQuestionAndKeyRows(database, { ...question, topicId, sortingOrder: position + index });
    }
  }
}

/**
 * Adds the new questions of an import in one transaction, all or none. A question the topic already holds (same type, wording and
 * choice texts: `buildQuestionContentKey`) or one repeated earlier in the import is skipped, and only then are the first ones that fit
 * taken: the topic holds at most `MAX_TOPIC_QUESTIONS`, counted again inside the transaction from the one read of its contents. A topic
 * with no room answers `full` and writes nothing. Each section is shifted once to make room, and the new questions go after the
 * section's own, in sheet order. A section's directions from the sheet are stored (mode `custom`) only for a type that gained a question,
 * had none before and has no directions of the user's own (no row, or the template one). Nothing new: nothing is written and the topic
 * is not touched. The topic is touched once. `count` is what was added.
 */
export async function insertImportedQuestions(
  database: SQLiteDatabase,
  topicId: string,
  questions: readonly TopicQuestion[],
  directions: Partial<Record<QuestionType, string>>,
  makeId: () => string,
  now: number,
): Promise<ImportResult> {
  let result: ImportResult = { status: 'missing' };
  await database.withTransactionAsync(async () => {
    const topic = await database.getFirstAsync<{ id: string }>('SELECT id FROM topics WHERE id = ?', topicId);
    if (!topic) return;

    const heldKeys = await listQuestionContentKeysInTopic(database, topicId);
    const roomLeft = findTopicRoomLeft(heldKeys.length);
    if (roomLeft === 0) {
      result = { status: 'full' };
      return;
    }
    const added = pickNewQuestions(questions, new Set(heldKeys)).fresh.slice(0, roomLeft);
    if (added.length === 0) {
      result = { status: 'imported', count: 0 };
      return;
    }

    const countsBefore = await countQuestionsByType(database, topicId);
    const directionsBefore = new Map((await listSectionDirections(database, topicId)).map((direction) => [direction.questionType, direction.mode]));

    await appendQuestionsBySection(database, topicId, added);
    for (const type of QUESTION_TYPES) {
      if (!added.some((question) => question.type === type)) continue;
      const text = directions[type];
      const mode = directionsBefore.get(type);
      const isNewSection = (countsBefore.get(type) ?? 0) === 0;
      if (text && isNewSection && (mode === undefined || mode === 'template')) {
        await saveSectionDirection(database, makeId(), topicId, { questionType: type, mode: 'custom', text });
      }
    }

    await touchTopic(database, topicId, now);
    result = { status: 'imported', count: added.length };
  });
  return result;
}
