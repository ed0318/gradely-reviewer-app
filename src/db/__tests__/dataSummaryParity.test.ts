import { describe, expect, it } from 'vitest';
import type { AttemptStatus } from '../records';
import { insertAttemptWithQuestions } from '../repositories/attempts';
import { readDataSummary } from '../repositories/dataSummaryReads';
import { insertExamWithFirstAttempt, listExamsPage } from '../repositories/exams';
import { summarizeLocalData } from '../repositories/localData';
import { deleteQuestion, insertQuestion } from '../repositories/questions';
import { deleteTopic, insertTopic, listTopicsPage } from '../repositories/topics';
import { buildAttempt, buildAttemptQuestions, buildExam, buildMultipleQuestion, buildOneOfEachType, buildTopic } from '../testing/fixtures';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

/**
 * U-11 "Done when": the Data summary screen, Settings' Data summary row and the lists the student sees agree. The
 * screen reads `readDataSummary`; the row reads `summarizeLocalData`; the tabs read `listTopicsPage` / `listExamsPage`.
 */

const ALL = { limit: 1_000, offset: 0 };

async function seededPhone() {
  const database = await openMigratedMemoryDatabase();
  await insertTopic(database, buildTopic());
  await insertTopic(database, buildTopic({ id: 'topic-2', title: 'Heredity – Mendel’s peas 🌱', updatedAt: 2_000 }));
  for (const question of buildOneOfEachType('topic-1')) await insertQuestion(database, question, 1_000);
  for (let index = 0; index < 3; index += 1) {
    await insertQuestion(database, buildMultipleQuestion({ id: `t2-q${index}`, topicId: 'topic-2', sortingOrder: index }), 1_000);
  }
  await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'finished', score: 2, totalPoints: 2, finishedAt: 3_000 }), buildAttemptQuestions());
  await insertExamWithFirstAttempt(
    database,
    buildExam({ id: 'exam-2', topicId: 'topic-2', name: 'Peas', createdAt: 2_500 }),
    buildAttempt({ id: 'attempt-e2', examId: 'exam-2', chargeId: 'charge-e2', status: 'in_progress' }),
    buildAttemptQuestions('attempt-e2'),
  );
  return database;
}

async function countsEverywhere(database: Awaited<ReturnType<typeof openMigratedMemoryDatabase>>) {
  const screen = await readDataSummary(database);
  const row = await summarizeLocalData(database);
  const topics = await listTopicsPage(database, ALL);
  const exams = await listExamsPage(database, ALL);
  return { screen, row, topics, exams };
}

describe('Data summary agrees with Settings and the tabs', () => {
  it('on a seeded phone: same topics, questions and exams on the screen, the Settings row, the Topics tab and the Exams tab', async () => {
    const { screen, row, topics, exams } = await countsEverywhere(await seededPhone());

    expect(row).toEqual({ topicCount: 2, questionCount: 7, examCount: 2 });
    expect({ topicCount: screen.topicCount, questionCount: screen.questionCount, examCount: screen.examCount }).toEqual(row);
    expect(topics).toHaveLength(screen.topicCount);
    expect(topics.reduce((sum, topic) => sum + topic.questionCount, 0)).toBe(screen.questionCount);
    expect(exams).toHaveLength(screen.examCount);
  });

  it('the per-type counts add up to the question total, and the largest is multiple choice', async () => {
    const { screen } = await countsEverywhere(await seededPhone());
    expect(screen.questionsByType).toEqual({ multiple: 4, truefalse: 1, identification: 1, essay: 1 });
    expect(Object.values(screen.questionsByType).reduce((sum, count) => sum + count, 0)).toBe(screen.questionCount);
  });

  it('on an empty phone: zeros everywhere, and the same zeros on the row', async () => {
    const { screen, row, topics, exams } = await countsEverywhere(await openMigratedMemoryDatabase());
    expect(row).toEqual({ topicCount: 0, questionCount: 0, examCount: 0 });
    expect([screen.topicCount, screen.questionCount, screen.examCount]).toEqual([0, 0, 0]);
    expect([topics.length, exams.length]).toEqual([0, 0]);
  });

  it('after deleting a question and a topic: both drop by the same amount, and exams stay (their scores outlive the topic)', async () => {
    const database = await seededPhone();
    await deleteQuestion(database, 'q-essay', 5_000);
    await deleteTopic(database, 'topic-2');
    const { screen, row, topics, exams } = await countsEverywhere(database);

    expect(row).toEqual({ topicCount: 1, questionCount: 3, examCount: 2 });
    expect({ topicCount: screen.topicCount, questionCount: screen.questionCount, examCount: screen.examCount }).toEqual(row);
    expect(screen.questionsByType).toEqual({ multiple: 1, truefalse: 1, identification: 1, essay: 0 });
    expect(topics).toHaveLength(1);
    expect(exams).toHaveLength(2);
  });
});

describe('Data summary: attempts by state', () => {
  it('counts only finished as finished and only in_progress as in progress; charging, unconfirmed, scheduled and ready are neither', async () => {
    const database = await openMigratedMemoryDatabase();
    await insertTopic(database, buildTopic());
    await insertExamWithFirstAttempt(database, buildExam(), buildAttempt({ status: 'finished', score: 1, totalPoints: 2, finishedAt: 3_000 }), buildAttemptQuestions());
    const others: AttemptStatus[] = ['charging', 'unconfirmed', 'scheduled', 'ready', 'in_progress', 'finished'];
    for (const [index, status] of others.entries()) {
      const id = `attempt-${index + 2}`;
      await insertAttemptWithQuestions(
        database,
        buildAttempt({ id, attemptNumber: index + 2, chargeId: `charge-${index + 2}`, status, ...(status === 'finished' ? { score: 2, totalPoints: 2, finishedAt: 4_000 } : {}) }),
        buildAttemptQuestions(id),
      );
    }

    expect(await readDataSummary(database)).toMatchObject({ examCount: 1, finishedAttemptCount: 2, inProgressAttemptCount: 1 });
  });
});
