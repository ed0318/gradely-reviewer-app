import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chargeExam } from '@/api/points';
import { getAttempt, listAttemptQuestions } from '@/db/repositories/attempts';
import { getExam } from '@/db/repositories/exams';
import { deleteQuestion, insertQuestion } from '@/db/repositories/questions';
import { insertTopic } from '@/db/repositories/topics';
import { buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * A charged exam from a template topic is repriced `min(saved, topic count now)` before its first request: it
 * follows the topic down, never up. Its questions are picked at random from the whole topic. Real SQLite.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('@/api/points', () => ({ chargeExam: vi.fn() }));
vi.mock('@/api/serverReachability', () => ({ canReachServer: async () => true }));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/notifications/examReminders', () => ({ cancelExamReminders: vi.fn(), listHeldReminderIds: vi.fn(), scheduleExamReminder: vi.fn() }));

const { savePendingExam, runCharge } = await import('../actions');

let database: TestDatabase;
const onBalance = vi.fn();
const sentCounts = () => vi.mocked(chargeExam).mock.calls.map(([charge]) => charge.itemCount);

/** A template topic with `ready` locked questions and `own` of the person's own. */
async function seedTemplateTopic(ready: number, own: number): Promise<void> {
  await insertTopic(database, buildTopic());
  await database.runAsync('UPDATE topics SET template_id = ? WHERE id = ?', 'hs-mathematics', 'topic-1');
  for (let index = 1; index <= ready; index += 1) {
    await insertQuestion(database, buildMultipleQuestion({ id: `q${index}`, question: `Ready ${index}`, sortingOrder: index }), 2_000);
    await database.runAsync('UPDATE topic_questions SET template_item_id = ? WHERE id = ?', `hs-math-${index}`, `q${index}`);
  }
  await addOwn(1, own);
}

async function addOwn(from: number, to: number): Promise<void> {
  for (let index = from; index <= to; index += 1) {
    await insertQuestion(database, buildMultipleQuestion({ id: `own${index}`, question: `Own ${index}`, sortingOrder: 1_000 + index }), 2_000);
  }
}

const save = (itemCount: number) =>
  savePendingExam({ examName: 'Quiz', topicId: 'topic-1', itemCount, shuffleQuestions: false, shuffleChoices: false, schedule: null }, 3_000);

beforeEach(async () => {
  vi.clearAllMocks();
  database = await openMigratedMemoryDatabase();
  state.database = database;
  vi.mocked(chargeExam).mockResolvedValue({ balanceUnits: 500 } as Awaited<ReturnType<typeof chargeExam>>);
});

describe('settling a template exam that has never been sent', () => {
  it('charges the count that was picked, not every question, and builds it from random questions of the whole topic', async () => {
    await seedTemplateTopic(30, 10);
    const pending = await save(20);
    const random = vi.fn().mockReturnValue(0.42);
    expect(await runCharge(pending, { onBalance, random })).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([20]);
    expect(random).toHaveBeenCalled();
    const questions = await listAttemptQuestions(database, pending.attemptId);
    expect(questions).toHaveLength(20);
    expect(new Set(questions.map((question) => question.question)).size).toBe(20);
    expect((await getAttempt(database, pending.attemptId))?.unitsCharged).toBe(20);
  });

  it('follows the topic down: 25 picked, 15 questions left, charges 15 and updates the exam', async () => {
    await seedTemplateTopic(10, 20);
    const pending = await save(25);
    for (let index = 1; index <= 15; index += 1) await deleteQuestion(database, `own${index}`, 4_000);
    expect(await runCharge(pending, { onBalance })).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([15]);
    const attempt = (await getAttempt(database, pending.attemptId))!;
    expect(attempt.unitsCharged).toBe(15);
    expect((await getExam(database, attempt.examId))?.itemCount).toBe(15);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(15);
  });

  it('never rises: questions added while it waited do not raise the count', async () => {
    await seedTemplateTopic(20, 0);
    const pending = await save(20);
    await addOwn(1, 30);
    await runCharge(pending, { onBalance });
    expect(sentCounts()).toEqual([20]);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(20);
  });

  it('drops the exam with nothing sent when the topic is empty', async () => {
    await seedTemplateTopic(0, 3);
    const pending = await save(3);
    for (let index = 1; index <= 3; index += 1) await deleteQuestion(database, `own${index}`, 4_000);
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'topic_empty' });
    expect(chargeExam).not.toHaveBeenCalled();
  });
});
