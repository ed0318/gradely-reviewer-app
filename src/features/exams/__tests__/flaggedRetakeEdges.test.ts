import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptQuestion } from '@/db/records';
import { listAttemptAnswers, listAttemptQuestions, listAttemptsByExam, saveAttemptAnswer, saveAttemptFlag } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * The flagged retake at the edges of the derived scope (AC1.1 to AC1.4), on real
 * SQLite: the largest flagged set (all but one), a flagged set the same size as the
 * missed set, a one-question exam, and a flagged retake of a retake. Each case checks
 * what is charged and what is built, since a wrong scope read means paying for one set
 * and getting another.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('@/api/points', () => ({ chargeExam: vi.fn() }));
vi.mock('@/api/serverReachability', () => ({ canReachServer: async () => true }));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn() }));
vi.mock('@/notifications/examReminders', () => ({ cancelExamReminders: vi.fn(), listHeldReminderIds: vi.fn(), scheduleExamReminder: vi.fn() }));

const { savePendingRetake, buildChargedAttempt } = await import('../actions');
const { buildRetakeOptions } = await import('../retakeOptions');
const { resolveRetakeScope } = await import('../retakeScope');

let database: TestDatabase;

type Seed = { sourceId?: string; ids: string[]; wrongIds: string[]; flaggedIds: string[]; shuffleQuestions?: boolean };

/** A finished first attempt of `exam-1`: true/false items, the wrong ones answered false. */
async function seedSource({ sourceId = 'source', ids, wrongIds, flaggedIds, shuffleQuestions = false }: Seed): Promise<void> {
  const exam = buildExam({ id: 'exam-1', topicId: null, itemCount: ids.length, shuffleQuestions, shuffleChoices: false });
  const attempt = buildAttempt({ id: sourceId, examId: exam.id, unitsCharged: ids.length, status: 'finished', finishedAt: 5_000 });
  const questions: AttemptQuestion[] = ids.map((id, index) => ({
    id: `${sourceId}-${id}`,
    attemptId: sourceId,
    position: index + 1,
    type: 'truefalse',
    question: `Question ${id}`,
    point: 1,
    answer: 'true',
    choices: null,
  }));
  await insertExamWithFirstAttempt(database, exam, attempt, questions);
  for (const id of ids) {
    await saveAttemptAnswer(database, { id: `${sourceId}-answer-${id}`, attemptQuestionId: `${sourceId}-${id}`, givenAnswer: wrongIds.includes(id) ? 'false' : 'true', isCorrect: null, isFlagged: false });
  }
  for (const id of flaggedIds) await saveAttemptFlag(database, { id: `${sourceId}-answer-${id}`, attemptQuestionId: `${sourceId}-${id}`, isFlagged: true });
}

const pending = (saved: Awaited<ReturnType<typeof savePendingRetake>>) => {
  if (saved === null || 'kind' in saved) throw new Error('expected a pending charge');
  return saved;
};
const texts = async (attemptId: string) => (await listAttemptQuestions(database, attemptId)).map((item) => item.question);
const findAttempt = async (attemptId: string) => (await listAttemptsByExam(database, 'exam-1')).find((attempt) => attempt.id === attemptId);

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
});

describe('all but one item flagged', () => {
  it('charges and builds the flagged items only, never read back as the whole exam', async () => {
    await seedSource({ ids: ['q1', 'q2', 'q3', 'q4', 'q5'], wrongIds: [], flaggedIds: ['q1', 'q2', 'q3', 'q4'] });
    const saved = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'flagged' }));
    expect(saved.itemCount).toBe(4);
    const waiting = await findAttempt(saved.attemptId);
    expect(waiting).toMatchObject({ onlyMissed: false, unitsCharged: 4, status: 'charging' });
    expect(resolveRetakeScope(waiting!, 5)).toBe('flagged');
    expect(await buildChargedAttempt(saved.attemptId)).toBe('built');
    expect(await texts(saved.attemptId)).toEqual(['Question q1', 'Question q2', 'Question q3', 'Question q4']);
  });
});

describe('a flagged set the same size as the missed set', () => {
  it('builds the flagged questions for the flagged retake and the missed ones for the missed retake, both waiting at once', async () => {
    await seedSource({ ids: ['q1', 'q2', 'q3', 'q4'], wrongIds: ['q1', 'q3'], flaggedIds: ['q2', 'q4'] });
    const flagged = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'flagged' }));
    const missed = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'missed' }));
    expect([flagged.itemCount, missed.itemCount]).toEqual([2, 2]);
    expect(flagged.chargeId).not.toBe(missed.chargeId);

    await buildChargedAttempt(missed.attemptId);
    await buildChargedAttempt(flagged.attemptId);
    expect(await texts(flagged.attemptId)).toEqual(['Question q2', 'Question q4']);
    expect(await texts(missed.attemptId)).toEqual(['Question q1', 'Question q3']);
  });

  it('a second tap on the flagged button reuses the same waiting attempt and key (a retry after offline)', async () => {
    await seedSource({ ids: ['q1', 'q2', 'q3', 'q4'], wrongIds: ['q1', 'q3'], flaggedIds: ['q2', 'q4'] });
    const first = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'flagged' }));
    const again = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'flagged' }));
    expect(again).toEqual(first);
    expect((await listAttemptsByExam(database, 'exam-1')).filter((attempt) => attempt.status === 'charging')).toHaveLength(1);
  });
});

describe('a one-question exam', () => {
  it('offers no flagged button when its only item is flagged, and a flagged request is saved as the shuffled retake', async () => {
    await seedSource({ ids: ['q1'], wrongIds: ['q1'], flaggedIds: ['q1'] });
    const options = buildRetakeOptions(await listAttemptQuestions(database, 'source'), await listAttemptAnswers(database, 'source'));
    expect(options).toEqual({ shuffled: { itemCount: 1, costUnits: 1 }, missed: { itemCount: 1, costUnits: 1 }, flagged: null });

    const saved = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'flagged' }));
    expect(resolveRetakeScope((await findAttempt(saved.attemptId))!, 1)).toBe('all');
    // The shuffled button then reuses it instead of reporting another retake waiting.
    expect(pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'shuffled' })).attemptId).toBe(saved.attemptId);
  });
});

describe('a flagged retake of a retake', () => {
  it('reads the scope against the retake’s own question count, not the original exam’s', async () => {
    // The original: five questions, two missed. Its missed retake is built and finished with q3 flagged.
    await seedSource({ ids: ['q1', 'q2', 'q3', 'q4', 'q5'], wrongIds: ['q1', 'q3'], flaggedIds: [] });
    const missedRetake = pending(await savePendingRetake({ sourceAttemptId: 'source', mode: 'missed' }));
    await buildChargedAttempt(missedRetake.attemptId);
    const retakeQuestions = await listAttemptQuestions(database, missedRetake.attemptId);
    expect(retakeQuestions.map((item) => item.question)).toEqual(['Question q1', 'Question q3']);
    database.raw.prepare("UPDATE exam_attempts SET status = 'finished', finished_at = 6000 WHERE id = ?").run(missedRetake.attemptId);
    for (const item of retakeQuestions) {
      await saveAttemptAnswer(database, { id: `answer-${item.id}`, attemptQuestionId: item.id, givenAnswer: 'true', isCorrect: null, isFlagged: false });
    }
    const flaggedItem = retakeQuestions.find((item) => item.question === 'Question q3')!;
    await saveAttemptFlag(database, { id: `answer-${flaggedItem.id}`, attemptQuestionId: flaggedItem.id, isFlagged: true });

    const flaggedRetake = pending(await savePendingRetake({ sourceAttemptId: missedRetake.attemptId, mode: 'flagged' }));
    expect(flaggedRetake.itemCount).toBe(1);
    await buildChargedAttempt(flaggedRetake.attemptId);
    expect(await texts(flaggedRetake.attemptId)).toEqual(['Question q3']);
  });
});
