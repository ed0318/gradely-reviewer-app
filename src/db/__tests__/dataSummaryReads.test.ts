import { describe, expect, it } from 'vitest';
import { insertAttemptWithQuestions } from '../repositories/attempts';
import { readDataSummary } from '../repositories/dataSummaryReads';
import { insertExamWithFirstAttempt } from '../repositories/exams';
import { insertQuestion } from '../repositories/questions';
import { insertTopic } from '../repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildMultipleQuestion, buildOneOfEachType, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

describe('the Data summary read', () => {
  it('counts nothing on an empty phone, and still reports the size of the file', async () => {
    const summary = await readDataSummary(await openMigratedMemoryDatabase());
    expect(summary).toMatchObject({
      topicCount: 0,
      questionCount: 0,
      questionsByType: { multiple: 0, truefalse: 0, identification: 0, essay: 0 },
      examCount: 0,
      finishedAttemptCount: 0,
      inProgressAttemptCount: 0,
    });
    expect(summary.databaseBytes).toBeGreaterThan(0);
  });

  it('counts topics, questions by type, exams and attempts by state', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Heredity' }));
    for (const question of buildOneOfEachType()) await insertQuestion(database, question, 1_000);
    await insertQuestion(database, buildMultipleQuestion({ id: 'q-multiple-2', sortingOrder: 4 }), 1_000);
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'finished' }), buildAttemptQuestions());
    await insertAttemptWithQuestions(database, buildAttempt({ id: 'attempt-2', attemptNumber: 2, chargeId: 'charge-2', status: 'in_progress' }), buildAttemptQuestions('attempt-2'));
    await insertAttemptWithQuestions(database, buildAttempt({ id: 'attempt-3', attemptNumber: 3, chargeId: 'charge-3', status: 'ready' }), buildAttemptQuestions('attempt-3'));

    expect(await readDataSummary(database)).toMatchObject({
      topicCount: 2,
      questionCount: 5,
      questionsByType: { multiple: 2, truefalse: 1, identification: 1, essay: 1 },
      examCount: 1,
      finishedAttemptCount: 1,
      inProgressAttemptCount: 1,
    });
  });

  it('writes nothing', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    const changesBefore = database.raw.prepare('SELECT total_changes() AS changes').get();
    await readDataSummary(database);
    expect(database.raw.prepare('SELECT total_changes() AS changes').get()).toEqual(changesBefore);
  });
});
