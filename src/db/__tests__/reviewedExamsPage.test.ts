import { describe, expect, it } from 'vitest';
import { insertExamWithFirstAttempt, listReviewedExamsPage } from '../repositories/exams';
import { insertTopic } from '../repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '../testing/memoryDatabase';

/** Home's "Continue reviewing" asks for this many (app/(tabs)/index.tsx REVIEWED_EXAMS). */
const HOME_LIMIT = 3;

async function openWithFinishedExams(finishedAts: ReadonlyArray<readonly [examId: string, finishedAt: number]>): Promise<TestDatabase> {
  const database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic());
  for (const [examId, finishedAt] of finishedAts) {
    const attemptId = `${examId}-attempt`;
    await insertExamWithFirstAttempt(
      database,
      buildExam({ id: examId, name: `Exam ${examId}` }),
      buildAttempt({ id: attemptId, examId, chargeId: `${examId}-charge`, status: 'finished', score: 5, totalPoints: 10, finishedAt }),
      buildAttemptQuestions(attemptId),
    );
  }
  return database;
}

const idsOf = (list: Array<{ examId: string }>) => list.map((item) => item.examId);

describe('listReviewedExamsPage with Home\'s limit of 3', () => {
  it.each([
    [0, []],
    [1, ['e1']],
    [3, ['e3', 'e2', 'e1']],
    [4, ['e4', 'e3', 'e2']],
  ] as const)('with %i exams taken, Home gets the newest ones, at most 3', async (count, expected) => {
    const database = await openWithFinishedExams(Array.from({ length: count }, (_, index) => [`e${index + 1}`, (index + 1) * 1_000] as const));
    expect(idsOf(await listReviewedExamsPage(database, { limit: HOME_LIMIT, offset: 0 }))).toEqual(expected);
  });

  it('Show all (no practical limit) gets the fourth exam Home leaves out', async () => {
    const database = await openWithFinishedExams([['e1', 1_000], ['e2', 2_000], ['e3', 3_000], ['e4', 4_000]]);
    expect(idsOf(await listReviewedExamsPage(database, { limit: 100_000, offset: 0 }))).toEqual(['e4', 'e3', 'e2', 'e1']);
  });

  it('orders exams finished in the same millisecond by id, as the Exams tab Last taken order does, so the three on Home are the first three of the full list', async () => {
    const database = await openWithFinishedExams([['c', 500], ['a', 500], ['z', 900], ['b', 500]]);
    const fromDatabase = await listReviewedExamsPage(database, { limit: 100_000, offset: 0 });
    expect(idsOf(fromDatabase)).toEqual(['z', 'a', 'b', 'c']);
    // Home's three are the first three of the full list.
    expect(idsOf(await listReviewedExamsPage(database, { limit: HOME_LIMIT, offset: 0 }))).toEqual(['z', 'a', 'b']);
  });
});
