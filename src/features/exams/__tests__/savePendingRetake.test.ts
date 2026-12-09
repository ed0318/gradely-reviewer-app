import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptQuestion, Exam } from '@/db/records';
import { listAttemptAnswers, listAttemptQuestions, listAttemptsByExam, markChargeUnconfirmed, saveAttemptAnswer, saveAttemptFlag } from '@/db/repositories/attempts';
import { insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * Retakes against a real SQLite database: what a flagged, missed or shuffled
 * retake saves, when a waiting one is reused, and what a charged one is built from.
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
vi.mock('@/notifications/examReminders', () => ({
  cancelExamReminders: vi.fn(),
  listHeldReminderIds: vi.fn(),
  scheduleExamReminder: vi.fn(),
}));

const { savePendingRetake, buildChargedAttempt } = await import('../actions');

let database: TestDatabase;

const SOURCE_ID = 'source';
const IDS = ['q1', 'q2', 'q3', 'q4', 'q5'];

const sourceQuestion = (id: string, position: number): AttemptQuestion => ({
  id: `${SOURCE_ID}-${id}`,
  attemptId: SOURCE_ID,
  position,
  type: 'truefalse',
  question: `Question ${id}`,
  point: 1,
  answer: 'true',
  choices: null,
});

/**
 * Five questions. q1 and q3 were answered wrong (missed); q2, q3 and q4 are
 * flagged. So: missed = q1, q3; flagged = q2, q3, q4.
 */
async function seedFinishedSource(options: { flaggedIds?: string[]; exam?: Partial<Exam> } = {}): Promise<void> {
  const exam = buildExam({ id: 'exam-1', topicId: null, itemCount: 5, shuffleQuestions: false, shuffleChoices: false, ...options.exam });
  const attempt = buildAttempt({ id: SOURCE_ID, examId: exam.id, unitsCharged: 5, status: 'finished', finishedAt: 5_000, score: 3, totalPoints: 5 });
  await insertExamWithFirstAttempt(database, exam, attempt, IDS.map((id, index) => sourceQuestion(id, index + 1)));
  const given: Record<string, string> = { q1: 'false', q2: 'true', q3: 'false', q4: 'true', q5: 'true' };
  for (const id of IDS) {
    await saveAttemptAnswer(database, { id: `answer-${id}`, attemptQuestionId: `${SOURCE_ID}-${id}`, givenAnswer: given[id], isCorrect: null, isFlagged: false });
  }
  for (const id of options.flaggedIds ?? ['q2', 'q3', 'q4']) {
    await saveAttemptFlag(database, { id: `answer-${id}`, attemptQuestionId: `${SOURCE_ID}-${id}`, isFlagged: true });
  }
}

async function countRetakes(): Promise<number> {
  return (await listAttemptsByExam(database, 'exam-1')).filter((attempt) => attempt.sourceAttemptId !== null).length;
}

async function builtQuestionTexts(attemptId: string): Promise<string[]> {
  return (await listAttemptQuestions(database, attemptId)).map((item) => item.question);
}

const isPending = (saved: Awaited<ReturnType<typeof savePendingRetake>>) => {
  if (saved === null || 'kind' in saved) throw new Error('expected a pending charge');
  return saved;
};

beforeEach(async () => {
  database = await openMigratedMemoryDatabase();
  state.database = database;
});

describe('saving a flagged retake', () => {
  it('charges one unit per flagged item and saves a charging attempt that is not only-missed', async () => {
    await seedFinishedSource();
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    expect(saved).toMatchObject({ examName: 'Cell biology quiz', itemCount: 3 });

    const attempt = (await listAttemptsByExam(database, 'exam-1')).find((item) => item.id === saved.attemptId);
    expect(attempt).toMatchObject({ status: 'charging', sourceAttemptId: SOURCE_ID, onlyMissed: false, unitsCharged: 3, chargeId: saved.chargeId });
  });

  it('reuses a waiting flagged retake: the same attempt and the same key', async () => {
    await seedFinishedSource();
    const first = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    const second = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    expect(second).toEqual(first);
    expect(await countRetakes()).toBe(1);
  });

  it('saves nothing when nothing is flagged', async () => {
    await seedFinishedSource({ flaggedIds: [] });
    expect(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' })).toBeNull();
    expect(await countRetakes()).toBe(0);
  });

  it('saves it as the shuffled retake when every item is flagged, so it reads back the same', async () => {
    await seedFinishedSource({ flaggedIds: IDS });
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    expect(saved.itemCount).toBe(5);
    expect(await buildChargedAttempt(saved.attemptId)).toBe('built');
    expect(await listAttemptQuestions(database, saved.attemptId)).toHaveLength(5);
  });

  it('returns null for a source attempt that is gone', async () => {
    expect(await savePendingRetake({ sourceAttemptId: 'missing', mode: 'flagged' })).toBeNull();
  });
});

describe('a retake whose charge was never confirmed', () => {
  it.each(['shuffled', 'flagged', 'missed'] as const)('is never reused or in the way: a %s retake saves a new attempt with a new key', async (mode) => {
    await seedFinishedSource();
    const unconfirmed = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode }));
    expect(await markChargeUnconfirmed(database, unconfirmed.attemptId)).toBe(true);

    const again = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode }));
    expect(again.attemptId).not.toBe(unconfirmed.attemptId);
    expect(again.chargeId).not.toBe(unconfirmed.chargeId);
    expect(await countRetakes()).toBe(2);
  });

  it('does not block the other mode either', async () => {
    await seedFinishedSource();
    const unconfirmed = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    await markChargeUnconfirmed(database, unconfirmed.attemptId);
    isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' }));
  });
});

describe('a waiting flagged or shuffled retake', () => {
  it('blocks the shuffled retake and saves nothing new', async () => {
    await seedFinishedSource();
    await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' });
    expect(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' })).toEqual({ kind: 'other_retake_waiting' });
    expect(await countRetakes()).toBe(1);
  });

  it('blocks the flagged retake while a shuffled one waits, and the shuffled one is reused', async () => {
    await seedFinishedSource();
    const shuffled = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' }));
    expect(shuffled.itemCount).toBe(5);
    expect(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' })).toEqual({ kind: 'other_retake_waiting' });
    expect(isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' }))).toEqual(shuffled);
    expect(await countRetakes()).toBe(1);
  });

  it('leaves the missed retake alone: it is tracked separately in both directions', async () => {
    await seedFinishedSource();
    const flagged = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    const missed = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'missed' }));
    expect(missed.itemCount).toBe(2);
    expect(missed.attemptId).not.toBe(flagged.attemptId);
    expect(isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'missed' }))).toEqual(missed);
    expect(isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }))).toEqual(flagged);
    expect(await countRetakes()).toBe(2);
  });

  it('lets a retake be saved again once the waiting one has been built', async () => {
    await seedFinishedSource();
    const first = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    await buildChargedAttempt(first.attemptId);
    const next = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' }));
    expect(next.attemptId).not.toBe(first.attemptId);
  });
});

describe('building a charged retake', () => {
  it('holds exactly the flagged questions, in the source order when the exam does not shuffle', async () => {
    await seedFinishedSource();
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    expect(await buildChargedAttempt(saved.attemptId)).toBe('built');
    expect(await builtQuestionTexts(saved.attemptId)).toEqual(['Question q2', 'Question q3', 'Question q4']);
    expect(await listAttemptAnswers(database, saved.attemptId)).toEqual([]);
  });

  it('follows the exam shuffle switch for the flagged retake', async () => {
    await seedFinishedSource({ exam: { shuffleQuestions: true } });
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    await buildChargedAttempt(saved.attemptId, () => 0);
    const texts = await builtQuestionTexts(saved.attemptId);
    expect([...texts].sort()).toEqual(['Question q2', 'Question q3', 'Question q4']);
    expect(texts).not.toEqual(['Question q2', 'Question q3', 'Question q4']);
  });

  it('builds the same flagged questions when settled later with the same attempt (a restart)', async () => {
    await seedFinishedSource();
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    // The app was killed here; at the next open the waiting attempt is the only thing left.
    expect(await buildChargedAttempt(saved.attemptId)).toBe('built');
    expect(await buildChargedAttempt(saved.attemptId)).toBe('already_built');
    expect(await listAttemptQuestions(database, saved.attemptId)).toHaveLength(3);
  });

  it('holds only the missed questions for a missed retake', async () => {
    await seedFinishedSource();
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'missed' }));
    await buildChargedAttempt(saved.attemptId);
    expect(await builtQuestionTexts(saved.attemptId)).toEqual(['Question q1', 'Question q3']);
  });

  it('holds every question, reshuffled whatever the exam says, for a shuffled retake', async () => {
    await seedFinishedSource({ exam: { shuffleQuestions: false } });
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'shuffled' }));
    await buildChargedAttempt(saved.attemptId, () => 0);
    const texts = await builtQuestionTexts(saved.attemptId);
    expect([...texts].sort()).toEqual(IDS.map((id) => `Question ${id}`));
    expect(texts).not.toEqual(IDS.map((id) => `Question ${id}`));
  });

  it('says source_missing when the flagged questions are gone', async () => {
    await seedFinishedSource();
    const saved = isPending(await savePendingRetake({ sourceAttemptId: SOURCE_ID, mode: 'flagged' }));
    database.raw.prepare('DELETE FROM attempt_answers').run();
    expect(await buildChargedAttempt(saved.attemptId)).toBe('source_missing');
  });
});
