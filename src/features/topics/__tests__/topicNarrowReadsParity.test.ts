import { beforeAll, describe, expect, it } from 'vitest';
import type { QuestionType, TopicQuestion } from '@/db/records';
import { countExamsByTopic, insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { countQuestionsByTypeWithTotal } from '@/db/repositories/questionCountReads';
import { buildLikePattern } from '@/db/repositories/questionList';
import { insertQuestion } from '@/db/repositories/questions';
import { getTopicHeader } from '@/db/repositories/topicHeaderReads';
import { getTopic, insertTopic } from '@/db/repositories/topics';
import { buildAttempt, buildExam, buildMultipleQuestion, buildOneOfEachType, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { explainReads, FULL_TABLE_SCAN } from '@/db/testing/queryPlan';

/**
 * Parity: `getTopicHeader` gives the topic header what the old path gave it (`getTopic` and `countExamsByTopic`), and
 * `countQuestionsByTypeWithTotal` gives the same counts as the old per-type count run for the search and for the
 * whole topic (kept here as a reference query). Plus the query plans.
 */

let database: TestDatabase;

/** The old per-section count, as a reference: questions of the topic matching `search` (empty: all), grouped by type. */
async function countQuestionsByType(topicId: string, search = ''): Promise<Record<QuestionType, number>> {
  const hasSearch = search.trim() !== '';
  const pattern = buildLikePattern(search);
  const rows = await database.getAllAsync<{ type: QuestionType; total: number }>(
    `SELECT q.type, COUNT(*) AS total FROM topic_questions q WHERE q.topic_id = ? ${hasSearch ? "AND (q.question LIKE ? ESCAPE '\\' OR q.answer LIKE ? ESCAPE '\\')" : ''} GROUP BY q.type`,
    topicId,
    ...(hasSearch ? [pattern, pattern] : []),
  );
  const counts: Record<QuestionType, number> = { multiple: 0, truefalse: 0, identification: 0, essay: 0 };
  for (const row of rows) counts[row.type] = row.total;
  return counts;
}

async function addQuestions(topicId: string, questions: TopicQuestion[]): Promise<void> {
  for (const question of questions) await insertQuestion(database, { ...question, topicId }, 5_000);
}

beforeAll(async () => {
  database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic({ id: 'topic-1', subjectLabel: 'Biology', generalDirections: 'Read each item.' }));
  await insertTopic(database, buildTopic({ id: 'topic-2', title: 'No subject', subjectLabel: null, generalDirections: '' }));
  await insertTopic(database, buildTopic({ id: 'topic-3', title: 'Quiet' }));
  await addQuestions('topic-1', buildOneOfEachType('topic-1'));
  await addQuestions('topic-1', [
    buildMultipleQuestion({ id: 'q-percent', topicId: 'topic-1', question: 'Which is 100% right_now?', sortingOrder: 4 }),
    { id: 'q-id-2', topicId: 'topic-1', question: 'Green pigment.', point: 1, sortingOrder: 5, type: 'identification', answer: 'Chlorophyll' },
    { id: 'q-tf-2', topicId: 'topic-1', question: 'The CELL wall is rigid.', point: 1, sortingOrder: 6, type: 'truefalse', answerIsTrue: true },
  ]);
  await addQuestions('topic-2', [{ id: 'q-other', topicId: 'topic-2', question: 'A cell in another topic.', point: 1, sortingOrder: 0, type: 'truefalse', answerIsTrue: false }]);
  for (const [index, topicId] of ['topic-1', 'topic-1', 'topic-2'].entries()) {
    await insertExamWithFirstAttempt(database, buildExam({ id: `exam-${index}`, topicId }), buildAttempt({ id: `attempt-${index}`, examId: `exam-${index}`, chargeId: `charge-${index}` }), []);
  }
});

describe('getTopicHeader: parity with getTopic and countExamsByTopic', () => {
  it.each(['topic-1', 'topic-2', 'topic-3', 'gone'])('%s: the same title, subject, directions and exam count', async (topicId) => {
    const topic = await getTopic(database, topicId);
    const header = await getTopicHeader(database, topicId);
    if (topic === null) {
      expect(header).toBeNull();
      return;
    }
    const { id, title, subjectLabel, generalDirections } = topic;
    expect(header).toEqual({ id, title, subjectLabel, generalDirections, templateId: topic.templateId, examCount: await countExamsByTopic(database, topicId) });
  });

  it('is one query, by primary key, with the count from exams(topic_id)', async () => {
    const plans = await explainReads(database, () => getTopicHeader(database, 'topic-1'));
    expect(plans).toHaveLength(1);
    expect(plans[0]).toMatch(/SEARCH t USING INDEX sqlite_autoindex_topics_\d \(id=\?\)/);
    expect(plans[0]).toContain('SEARCH e USING COVERING INDEX exams__topic_id (topic_id=?)');
    expect(plans[0]).not.toMatch(FULL_TABLE_SCAN);
  });
});

describe('countQuestionsByTypeWithTotal: parity with the reference count, twice', () => {
  const SEARCHES = ['', '   ', 'cell', 'CELL', 'mitochondrion', '100%', 'right_now', '%', '_', '\\', 'no such words'];

  it.each(SEARCHES)('search %j: matching = countQuestionsByType(search), whole = countQuestionsByType()', async (search) => {
    const counts = await countQuestionsByTypeWithTotal(database, 'topic-1', search);
    expect(counts.matching).toEqual(await countQuestionsByType('topic-1', search));
    expect(counts.whole).toEqual(await countQuestionsByType('topic-1'));
  });

  it('a topic with no questions, and one that is gone, count zero everywhere', async () => {
    const zero = { multiple: 0, truefalse: 0, identification: 0, essay: 0 };
    expect(await countQuestionsByTypeWithTotal(database, 'topic-3', 'cell')).toEqual({ matching: zero, whole: zero });
    expect(await countQuestionsByTypeWithTotal(database, 'gone')).toEqual({ matching: zero, whole: zero });
  });

  it('a search is answered in one query through topic_questions(topic_id, sorting_order)', async () => {
    const plans = await explainReads(database, () => countQuestionsByTypeWithTotal(database, 'topic-1', 'cell'));
    expect(plans).toHaveLength(1);
    expect(plans[0]).toContain('SEARCH q USING INDEX topic_questions__topic_order (topic_id=?)');
    expect(plans[0]).not.toMatch(FULL_TABLE_SCAN);
  });
});
