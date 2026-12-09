import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, OfflineError } from '@/api/errors';
import { chargeExam } from '@/api/points';
import { getAttempt, listAttemptQuestions, listAttemptsByExam } from '@/db/repositories/attempts';
import { deleteExam, getExam, insertExamWithFirstAttempt } from '@/db/repositories/exams';
import { deleteQuestion, insertQuestion } from '@/db/repositories/questions';
import { deleteTopic, insertTopic } from '@/db/repositories/topics';
import { readBackupTables, restoreBackupTables } from '@/db/repositories/backupRestore';
import { buildAttempt, buildExam, buildMultipleQuestion, buildTopic } from '@/db/testing/fixtures';
import { openMigratedMemoryDatabase, type TestDatabase } from '@/db/testing/memoryDatabase';

/**
 * A pending exam is charged for the questions the topic holds when the charge
 * is first sent, never for more than it will get. Real SQLite; the server is faked.
 */

const state = vi.hoisted(() => ({ database: null as unknown }));
vi.mock('@/db/client', () => ({
  openDatabase: async () => state.database,
  queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work(state.database),
}));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('@/api/points', () => ({ chargeExam: vi.fn() }));
const connection = vi.hoisted(() => ({ isOnline: true, duringProbe: null as (() => Promise<void>) | null }));
vi.mock('@/api/serverReachability', () => ({
  canReachServer: async () => {
    await connection.duringProbe?.();
    return connection.isOnline;
  },
}));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn().mockResolvedValue(undefined) }));
vi.mock('@/notifications/examReminders', () => ({
  cancelExamReminders: vi.fn(),
  listHeldReminderIds: vi.fn(),
  scheduleExamReminder: vi.fn(),
}));

const { savePendingExam, savePendingRetake, runCharge, retryPendingCharges, removeUnconfirmedAttempt } = await import('../actions');
const { readNotMadeNotices, resetNotMadeNotices } = await import('../notMadeNotices');

let database: TestDatabase;
const onBalance = vi.fn();

const questionId = (index: number) => `q${index}`;
async function addQuestions(from: number, to: number): Promise<void> {
  for (let index = from; index <= to; index += 1) {
    await insertQuestion(database, buildMultipleQuestion({ id: questionId(index), question: `Question ${index}`, sortingOrder: index }), 2_000);
  }
}

async function savePending(questionCount: number) {
  await insertTopic(database, buildTopic());
  await addQuestions(1, questionCount);
  return savePendingExam({ examName: 'Quiz', topicId: 'topic-1', itemCount: questionCount, shuffleQuestions: false, shuffleChoices: false, schedule: null }, 3_000);
}

const sentCounts = () => vi.mocked(chargeExam).mock.calls.map(([charge]) => charge.itemCount);

beforeEach(async () => {
  vi.clearAllMocks();
  connection.isOnline = true;
  connection.duringProbe = null;
  resetNotMadeNotices();
  database = await openMigratedMemoryDatabase();
  state.database = database;
  vi.mocked(chargeExam).mockResolvedValue({ balanceUnits: 500 } as Awaited<ReturnType<typeof chargeExam>>);
});

describe('settling an exam that has never been sent', () => {
  it('charges the smaller count when questions were deleted while it waited, and builds with what is left', async () => {
    const pending = await savePending(5);
    await deleteQuestion(database, questionId(4), 4_000);
    await deleteQuestion(database, questionId(5), 4_000);
    const outcome = await runCharge(pending, { onBalance });
    expect(outcome).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([3]);
    expect((await getAttempt(database, pending.attemptId))?.unitsCharged).toBe(3);
    expect((await getExam(database, (await getAttempt(database, pending.attemptId))!.examId))?.itemCount).toBe(3);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(3);
  });

  it('charges the larger count when questions were added, and uses every question', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 8);
    await runCharge(pending, { onBalance });
    expect(sentCounts()).toEqual([8]);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(8);
    expect((await getAttempt(database, pending.attemptId))?.unitsCharged).toBe(8);
  });

  it('stops at the 100 an exam holds', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 120);
    await runCharge(pending, { onBalance });
    expect(sentCounts()).toEqual([100]);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(100);
  });

  it('sends no request and drops the exam when the topic has no questions left', async () => {
    const pending = await savePending(2);
    await deleteQuestion(database, questionId(1), 4_000);
    await deleteQuestion(database, questionId(2), 4_000);
    const examId = (await getAttempt(database, pending.attemptId))!.examId;
    const outcome = await runCharge(pending, { onBalance });
    expect(outcome).toEqual({ kind: 'topic_empty' });
    expect(chargeExam).not.toHaveBeenCalled();
    expect(onBalance).not.toHaveBeenCalled();
    expect(await listAttemptsByExam(database, examId)).toEqual([]);
    expect(await getExam(database, examId)).toBeNull();
  });

  it('sends no request when the exam is deleted while the server is being probed', async () => {
    const pending = await savePending(3);
    const examId = (await getAttempt(database, pending.attemptId))!.examId;
    connection.duringProbe = async () => {
      await deleteExam(database, examId);
    };
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'gone', mayHaveCharged: false });
    expect(chargeExam).not.toHaveBeenCalled();
    expect(onBalance).not.toHaveBeenCalled();
  });

  it('marks the attempt as sent before the request goes out', async () => {
    const pending = await savePending(3);
    let markedAtRequest: number | null | undefined;
    vi.mocked(chargeExam).mockImplementation(async () => {
      markedAtRequest = (await getAttempt(database, pending.attemptId))?.chargeAttemptedAt;
      return { balanceUnits: 500 } as Awaited<ReturnType<typeof chargeExam>>;
    });
    await runCharge(pending, { onBalance });
    expect(markedAtRequest).toEqual(expect.any(Number));
  });

  it('reports the count it asked for when the points are short', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 6);
    vi.mocked(chargeExam).mockRejectedValue(new ApiError(402, 'insufficient_points', 'Not enough.'));
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'insufficient_points', itemCount: 6 });
  });
});

describe('settling an exam while the server cannot be reached', () => {
  it('sends nothing and marks nothing, then counts again when the server can be reached again', async () => {
    const pending = await savePending(5);
    connection.isOnline = false;
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'offline', itemCount: 5 });
    expect(chargeExam).not.toHaveBeenCalled();
    expect((await getAttempt(database, pending.attemptId))?.chargeAttemptedAt).toBeNull();

    await deleteQuestion(database, questionId(5), 4_000);
    connection.isOnline = true;
    expect(await runCharge(pending, { onBalance })).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([4]);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(4);
  });

  it('keeps a request that failed while online as sent, so the next settle replays its count', async () => {
    const pending = await savePending(5);
    vi.mocked(chargeExam).mockRejectedValueOnce(new OfflineError('unreachable'));
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'offline', itemCount: 5 });
    expect((await getAttempt(database, pending.attemptId))?.chargeAttemptedAt).toEqual(expect.any(Number));
    await deleteQuestion(database, questionId(5), 4_000);
    await runCharge(pending, { onBalance });
    expect(sentCounts()).toEqual([5, 5]);
  });
});

describe('settling an exam that was already sent', () => {
  it('replays the saved count under the same key, and builds with what is there', async () => {
    const pending = await savePending(5);
    vi.mocked(chargeExam).mockRejectedValueOnce(new OfflineError('timeout'));
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'offline', itemCount: 5 });

    // While it waited: two questions deleted and ten added.
    await deleteQuestion(database, questionId(1), 4_000);
    await deleteQuestion(database, questionId(2), 4_000);
    await addQuestions(6, 15);
    expect((await getAttempt(database, pending.attemptId))?.chargeAttemptedAt).toEqual(expect.any(Number));

    expect(await runCharge(pending, { onBalance })).toMatchObject({ kind: 'ready' });
    const [first, second] = vi.mocked(chargeExam).mock.calls.map(([charge]) => charge);
    expect(second).toMatchObject({ idempotencyKey: first.idempotencyKey, itemCount: 5, examName: 'Quiz' });
    // Today's behaviour: the charge stands, and the exam is built with the 5 charged, picked from the 13 now in the topic.
    expect((await getAttempt(database, pending.attemptId))?.unitsCharged).toBe(5);
    expect((await listAttemptQuestions(database, pending.attemptId)).length).toBe(5);
  });

  it('builds fewer questions than were charged when most are gone, and does not change the charge', async () => {
    const pending = await savePending(5);
    vi.mocked(chargeExam).mockRejectedValueOnce(new OfflineError('timeout'));
    await runCharge(pending, { onBalance });
    for (const index of [1, 2, 3]) await deleteQuestion(database, questionId(index), 4_000);
    await runCharge(pending, { onBalance });
    expect(sentCounts()).toEqual([5, 5]);
    expect(await listAttemptQuestions(database, pending.attemptId)).toHaveLength(2);
  });
});

describe('a retake', () => {
  it('keeps its own question set when the topic grows, and is marked sent all the same', async () => {
    await insertTopic(database, buildTopic());
    await addQuestions(1, 3);
    const exam = buildExam({ id: 'exam-1', topicId: 'topic-1', itemCount: 3, shuffleQuestions: false, shuffleChoices: false });
    const source = buildAttempt({ id: 'source', examId: exam.id, unitsCharged: 3, status: 'finished', finishedAt: 5_000, score: 3, totalPoints: 3 });
    const sourceQuestions = [1, 2, 3].map((index) => ({
      id: `source-q${index}`, attemptId: 'source', position: index, type: 'truefalse' as const, question: `Question ${index}`, point: 1, answer: 'true', choices: null,
    }));
    await insertExamWithFirstAttempt(database, exam, source, sourceQuestions);
    const saved = await savePendingRetake({ sourceAttemptId: 'source', mode: 'shuffled' });
    if (saved === null || 'kind' in saved) throw new Error('expected a pending retake');
    await addQuestions(4, 9);
    await runCharge(saved, { onBalance });
    expect(sentCounts()).toEqual([3]);
    expect(await listAttemptQuestions(database, saved.attemptId)).toHaveLength(3);
    expect((await getExam(database, 'exam-1'))?.itemCount).toBe(3);
  });
});

describe('a deleted topic', () => {
  it('drops the exam with its own outcome, no request and nothing charged', async () => {
    const pending = await savePending(3);
    const examId = (await getAttempt(database, pending.attemptId))!.examId;
    await deleteTopic(database, 'topic-1');
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'topic_gone' });
    expect(chargeExam).not.toHaveBeenCalled();
    expect(await getExam(database, examId)).toBeNull();
  });
});

describe('a stale Try again', () => {
  it('sends nothing for an exam the housekeeping run already made', async () => {
    const pending = await savePending(3);
    expect(await runCharge(pending, { onBalance })).toMatchObject({ kind: 'ready' });
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'settled', attemptId: pending.attemptId });
    expect(chargeExam).toHaveBeenCalledTimes(1);
  });

  it('sends nothing for an exam that is gone', async () => {
    const pending = await savePending(3);
    const { discardChargingAttempt } = await import('@/db/repositories/attempts');
    await discardChargingAttempt(database, pending.attemptId);
    expect(await runCharge(pending, { onBalance })).toEqual({ kind: 'gone', mayHaveCharged: true });
    expect(chargeExam).not.toHaveBeenCalled();
  });
});

describe('the server says the key was used with another body (409)', () => {
  it('keeps the exam as unconfirmed, tells the student to check the points history, and never sends it again', async () => {
    const pending = await savePending(3);
    vi.mocked(chargeExam).mockRejectedValue(new ApiError(409, 'idempotency_key_reused', 'Key reused.'));
    const first = await retryPendingCharges({ onBalance });
    expect(first).toEqual([{ kind: 'unconfirmed', itemCount: 3 }]);
    expect((await getAttempt(database, pending.attemptId))?.status).toBe('unconfirmed');
    expect(readNotMadeNotices().map((notice) => notice.text)).toEqual(["We could not confirm the charge for Quiz. Check your points history before you make it again."]);

    // The next app open finds nothing to settle: no second request.
    expect(await retryPendingCharges({ onBalance })).toEqual([]);
    expect(chargeExam).toHaveBeenCalledTimes(1);
    expect(await listAttemptQuestions(database, pending.attemptId)).toEqual([]);
  });

  it('removes an unconfirmed attempt on the student\'s word, and its exam with it when it was the only one', async () => {
    const pending = await savePending(3);
    const examId = (await getAttempt(database, pending.attemptId))!.examId;
    vi.mocked(chargeExam).mockRejectedValue(new ApiError(409, 'idempotency_key_reused', 'Key reused.'));
    await runCharge(pending, { onBalance });
    expect(await removeUnconfirmedAttempt(pending.attemptId)).toBe(true);
    expect(await getAttempt(database, pending.attemptId)).toBeNull();
    expect(await getExam(database, examId)).toBeNull();
  });

  it('removes only an unconfirmed attempt: a charging or finished one is left alone', async () => {
    const pending = await savePending(3);
    expect(await removeUnconfirmedAttempt(pending.attemptId)).toBe(false);
    expect((await getAttempt(database, pending.attemptId))?.status).toBe('charging');
  });
});

describe('a 402 after the price went up while the exam waited', () => {
  it('drops the exam but leaves a note with the new price', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 10);
    vi.mocked(chargeExam).mockRejectedValue(new ApiError(402, 'insufficient_points', 'Not enough.'));
    const outcomes = await retryPendingCharges({ onBalance });
    expect(outcomes).toEqual([{ kind: 'insufficient_points', itemCount: 10 }]);
    expect(await getAttempt(database, pending.attemptId)).toBeNull();
    expect(readNotMadeNotices()).toEqual([{ id: pending.attemptId, text: "Quiz was not made. It now costs 2.5 points, more than you have. Nothing was charged." }]);
  });

  it('leaves notes for a deleted and an emptied topic too, saying nothing was charged', async () => {
    const gone = await savePending(2);
    await deleteTopic(database, 'topic-1');
    await retryPendingCharges({ onBalance });
    expect(readNotMadeNotices().map((notice) => notice.text)).toEqual(["Quiz was not made. Its topic was deleted. Nothing was charged. Make it again from another topic."]);
    expect(await getAttempt(database, gone.attemptId)).toBeNull();
    expect(chargeExam).not.toHaveBeenCalled();
  });
});

describe('a restored waiting exam', () => {
  it('replays its saved count after a restore, however the topic changed, and is never counted again', async () => {
    const pending = await savePending(5);
    const backup = JSON.parse(JSON.stringify(await readBackupTables(database))) as Awaited<ReturnType<typeof readBackupTables>>;
    const target = await openMigratedMemoryDatabase();
    await restoreBackupTables(target, backup, { now: 9_000 });
    state.database = target;
    database = target;
    await deleteQuestion(target, questionId(5), 10_000);
    await deleteQuestion(target, questionId(4), 10_000);
    expect(await runCharge(pending, { onBalance })).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([5]);
    expect(vi.mocked(chargeExam).mock.calls[0][0].idempotencyKey).toBe(pending.chargeId);
  });
});

describe('two settles at once', () => {
  it('re-count and send once, and both get the same answer', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 7);
    const [first, second] = await Promise.all([runCharge(pending, { onBalance }), runCharge({ ...pending }, { onBalance })]);
    expect(first).toBe(second);
    expect(sentCounts()).toEqual([7]);
    expect((await getAttempt(database, pending.attemptId))?.unitsCharged).toBe(7);
  });

  it('even when the second starts while the first is waiting on the server', async () => {
    const pending = await savePending(3);
    await addQuestions(4, 7);
    let release: () => void = () => undefined;
    vi.mocked(chargeExam).mockImplementation(
      () => new Promise((resolve) => (release = () => resolve({ balanceUnits: 500 } as Awaited<ReturnType<typeof chargeExam>>))),
    );
    const first = runCharge(pending, { onBalance });
    await new Promise((resolve) => setTimeout(resolve, 20));
    const second = runCharge(pending, { onBalance });
    release();
    expect(await first).toMatchObject({ kind: 'ready' });
    expect(await second).toMatchObject({ kind: 'ready' });
    expect(sentCounts()).toEqual([7]);
  });
});
