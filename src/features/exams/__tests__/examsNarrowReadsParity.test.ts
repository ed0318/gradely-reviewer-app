import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus } from '@/db/records';
import { insertAttemptWithQuestions } from '@/db/repositories/attempts';
import { findDefaultExamTopicId } from '@/db/repositories/examTopicChoiceReads';
import { insertExamWithFirstAttempt, listReviewedExamsPage } from '@/db/repositories/exams';
import { listLastFinishedAtByExam } from '@/db/repositories/lastTakenReads';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic, listTopicsPage } from '@/db/repositories/topics';
import { buildAttempt, buildExam, buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';
import { explainReads } from '@/db/testing/queryPlan';

/**
 * Parity: `readLastTakenDates` (one grouped read, `listLastFinishedAtByExam`) gives the Exams tab's Last taken order what
 * the old path gave it (the last finish time of each exam in `listReviewedExamsPage`), and `readExamChoice(undefined)`
 * (`findDefaultExamTopicId`) picks the topic the old path picked (the first of `listTopicsPage` that has questions, else
 * the first). Plus the query plans.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({ openDatabase: async () => state.database, queueWrite: vi.fn() }));

const { readExamChoice, readLastTakenDates } = await import('../queries');

/** Mirrors `DEFAULT_PICK_WINDOW` in `exams/queries.ts`: the wiring passes that constant. */
const PICK_WINDOW = 30;

let database: TestDatabase;

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
});

/** The old path: every exam with a finished attempt, with the finish time of its latest one. */
async function readLastTakenFromReviewedExams(): Promise<Map<string, number>> {
  const reviewed = await listReviewedExamsPage(database, { limit: 1_000, offset: 0 });
  return new Map(reviewed.map((exam) => [exam.examId, exam.lastFinishedAt]));
}

type Sitting = { status: AttemptStatus; finishedAt: number | null };

async function addExam(examId: string, sittings: Sitting[], topicId: string | null = null): Promise<void> {
  const attemptOf = (sitting: Sitting, number: number) =>
    buildAttempt({ id: `${examId}-a${number}`, examId, attemptNumber: number, chargeId: `${examId}-c${number}`, status: sitting.status, finishedAt: sitting.finishedAt, score: 1, totalPoints: 2 });
  await insertExamWithFirstAttempt(database, buildExam({ id: examId, topicId }), attemptOf(sittings[0], 1), []);
  for (let index = 1; index < sittings.length; index += 1) await insertAttemptWithQuestions(database, attemptOf(sittings[index], index + 1), []);
}

describe('readLastTakenDates: parity with listReviewedExamsPage', () => {
  it('the same exam ids and the same newest finish time, whatever else the exams hold', async () => {
    await addExam('many', [
      { status: 'finished', finishedAt: 5_000 },
      { status: 'finished', finishedAt: 9_000 },
      { status: 'finished', finishedAt: 7_000 },
      { status: 'in_progress', finishedAt: null },
    ]);
    await addExam('tied', [
      { status: 'finished', finishedAt: 4_000 },
      { status: 'finished', finishedAt: 4_000 },
    ]);
    await addExam('never', [{ status: 'scheduled', finishedAt: null }, { status: 'ready', finishedAt: null }]);
    await addExam('charging', [{ status: 'charging', finishedAt: null }]);
    await addExam('unconfirmed-later', [{ status: 'finished', finishedAt: 1_000 }, { status: 'unconfirmed', finishedAt: 99_000 }]);
    const old = await readLastTakenFromReviewedExams();
    const narrow = await readLastTakenDates();
    expect(narrow).toEqual(old);
    expect(narrow).toEqual(new Map([['many', 9_000], ['tied', 4_000], ['unconfirmed-later', 1_000]]));
  });

  it('is empty with no finished attempt', async () => {
    await addExam('never', [{ status: 'ready', finishedAt: null }]);
    expect(await readLastTakenDates()).toEqual(await readLastTakenFromReviewedExams());
    expect((await readLastTakenDates()).size).toBe(0);
  });

  it('is one grouped query over exam_attempts(status, finished_at), with no table scan', async () => {
    const plans = await explainReads(database, () => listLastFinishedAtByExam(database));
    expect(plans).toHaveLength(1);
    expect(plans[0]).toContain('SEARCH a USING INDEX exam_attempts__status_finished (status=?)');
    expect(plans[0]).not.toContain('SCAN a');
  });
});

describe('readExamChoice(undefined): parity with the first topic that has questions in listTopicsPage', () => {
  async function addTopic(id: string, updatedAt: number, questionCount: number): Promise<void> {
    await insertTopic(database, buildTopic({ id, title: id, updatedAt }));
    for (let index = 0; index < questionCount; index += 1) {
      await insertQuestion(database, buildMultipleQuestion({ id: `${id}-q${index}`, topicId: id, sortingOrder: index }), updatedAt);
    }
    // insertQuestion touches the topic; put its edit time back where the case wants it.
    await database.runAsync('UPDATE topics SET updated_at = ? WHERE id = ?', updatedAt, id);
  }

  async function expectSamePick(expected: string | null): Promise<void> {
    const newest = await listTopicsPage(database, { limit: PICK_WINDOW, offset: 0 });
    const old = (newest.find((topic) => topic.questionCount > 0) ?? newest[0])?.id ?? null;
    expect((await readExamChoice(undefined))?.id ?? null).toBe(old);
    expect(await findDefaultExamTopicId(database, PICK_WINDOW)).toBe(old);
    expect(old).toBe(expected);
  }

  it('no topics: null', async () => {
    await expectSamePick(null);
  });

  it('the newest topic that has questions, over a newer empty one', async () => {
    await addTopic('newest-empty', 3_000, 0);
    await addTopic('older-full', 2_000, 2);
    await addTopic('oldest-full', 1_000, 1);
    await expectSamePick('older-full');
  });

  it('no topic has questions: the newest', async () => {
    await addTopic('a', 1_000, 0);
    await addTopic('b', 2_000, 0);
    await expectSamePick('b');
  });

  it('the same edit time: the lower id first, as the Topics list orders it', async () => {
    await addTopic('topic-b', 2_000, 1);
    await addTopic('topic-a', 2_000, 1);
    await expectSamePick('topic-a');
  });

  it('only a topic past the 30 newest has questions: the newest, as today', async () => {
    await addTopic('old-full', 1, 1);
    for (let index = 0; index < PICK_WINDOW; index += 1) await addTopic(`empty-${String(index).padStart(2, '0')}`, 1_000 + index, 0);
    await expectSamePick(`empty-${PICK_WINDOW - 1}`);
  });

  it('is one query; topic_questions is probed by its topic index (topics itself has no updated_at index, see Findings)', async () => {
    await addTopic('a', 1_000, 1);
    const plans = await explainReads(database, () => findDefaultExamTopicId(database, PICK_WINDOW));
    expect(plans).toHaveLength(1);
    expect(plans[0]).toContain('SEARCH q USING COVERING INDEX topic_questions__topic_order (topic_id=?)');
    expect(plans[0]).toContain('SCAN t');
  });
});
