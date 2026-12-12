import { beforeAll, describe, expect, it, vi } from 'vitest';
import { insertAttemptWithQuestions } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildOneOfEachType, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * How many SQL statements each narrowed screen read sends, on a real database (docs/specs/reviewer-query-layer.md,
 * Progress log). The "was" numbers are what the same read sent before the narrow reads, from the old code's statements.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({ openDatabase: async () => state.database, queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));

const { readWeakSpots, startWeakSpotsReads } = await import('../queries');
const { ALL_TOPICS } = await import('../weakSpotsTopicFilter');
const { readTopicSummary } = await import('@/features/topics/queries');
const { readQuestionFeed } = await import('@/features/questions/queries');
const { readLastTakenDates, readExamChoice } = await import('@/features/exams/queries');

let database: TestDatabase;

/** Statements sent while `run` goes. */
async function countStatements(run: () => Promise<unknown>): Promise<number> {
  let sent = 0;
  const spies = (['getAllAsync', 'getFirstAsync', 'runAsync'] as const).map((method) => {
    const original = database[method].bind(database) as (...args: unknown[]) => Promise<unknown>;
    return vi.spyOn(database, method).mockImplementation(((...args: unknown[]) => {
      sent += 1;
      return original(...args);
    }) as never);
  });
  await run();
  for (const spy of spies) spy.mockRestore();
  return sent;
}

beforeAll(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
  await insertTopic(database, buildTopic({ id: 'topic-1', title: 'Cells' }));
  for (const question of buildOneOfEachType('topic-1')) await insertQuestion(database, question, 1_000);
  await insertExamWithFirstAttempt(database, buildExam({ id: 'exam-1', topicId: 'topic-1' }), buildAttempt({ id: 'a1', examId: 'exam-1', status: 'finished', finishedAt: 5_000, score: 1, totalPoints: 2 }), buildAttemptQuestions('a1'));
  for (const number of [2, 3]) {
    await insertAttemptWithQuestions(database, buildAttempt({ id: `a${number}`, examId: 'exam-1', attemptNumber: number, chargeId: `c${number}`, status: 'finished', finishedAt: 5_000 + number, score: 1, totalPoints: 2 }), buildAttemptQuestions(`a${number}`));
  }
});

describe('statements sent by each narrowed read', () => {
  const never = new AbortController().signal;
  const listeners = { onOptions: () => undefined, onChoiceGone: () => undefined };

  it('Weak spots, 3 attempts: 3 statements (was 8: one index page, the exams list, two per attempt)', async () => {
    expect(await countStatements(() => readWeakSpots(startWeakSpotsReads(), ALL_TOPICS, never, listeners))).toBe(3);
  });

  it('Weak spots, a change of choice with the menu and some items held: the window and only the missing items', async () => {
    const reads = startWeakSpotsReads();
    await readWeakSpots(reads, ALL_TOPICS, never, listeners);
    expect(await countStatements(() => readWeakSpots(reads, 'topic-1', never, listeners))).toBe(1);
  });

  it('Topic header: 1 statement (was 2: the topic row, then its exam count)', async () => {
    expect(await countStatements(() => readTopicSummary('topic-1', never))).toBe(1);
  });

  it('Question list under a search: 5 statements (was 6: the page is 4, then the counts for the search and again for the whole topic)', async () => {
    expect(await countStatements(() => readQuestionFeed('topic-1', 'a', 10, never))).toBe(5);
  });

  it('Question list with no search: 5 statements (was 5)', async () => {
    expect(await countStatements(() => readQuestionFeed('topic-1', '', 10, never))).toBe(5);
  });

  it('Exams tab Last taken: 1 statement returning one row per exam (was 1 statement returning the whole summary of every reviewed exam)', async () => {
    expect(await countStatements(() => readLastTakenDates())).toBe(1);
  });

  it('New exam with no topic asked for: 4 statements (was 4; the first no longer reads every topic column and its question count)', async () => {
    expect(await countStatements(() => readExamChoice(undefined))).toBe(4);
  });
});
