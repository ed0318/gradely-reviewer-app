import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7): which exam and attempt saves
 * tell other screens that exams changed today. Wave B keeps `announceExamsChanged` and its callers and makes
 * it invalidate the `exams` root, so this map is the "marks stale" column as it stands. The Take screen's
 * per-answer saves announce nothing, so nothing re-reads per answer (spec B2 table: "None").
 */

vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})), queueWrite: async <T,>(work: (database: unknown) => Promise<T>) => work({}) }));
vi.mock('@/db/repositories/attempts');
vi.mock('@/db/repositories/exams');
vi.mock('@/db/repositories/questions');
vi.mock('@/api/points', () => ({ chargeExam: vi.fn() }));
vi.mock('@/api/serverReachability', () => ({ canReachServer: vi.fn(async () => true) }));
vi.mock('@/features/points/actions', () => ({ checkLowPoints: vi.fn() }));
vi.mock('@/notifications/examReminders', () => ({ cancelExamReminders: vi.fn(), listHeldReminderIds: vi.fn(), scheduleExamReminder: vi.fn() }));
vi.mock('@/devLog/actionLog', () => ({ logAction: vi.fn() }));
vi.mock('expo-crypto', async () => ({ randomUUID: (await import('node:crypto')).randomUUID }));
vi.mock('../examsChangeSignal', () => ({ announceExamsChanged: vi.fn(), useExamsChangeVersion: () => 0 }));

const attempts = await import('@/db/repositories/attempts');
const exams = await import('@/db/repositories/exams');
const { announceExamsChanged } = await import('../examsChangeSignal');
const { removeExam, removeUnconfirmedAttempt, savePendingExam } = await import('../actions');
const { beginAttempt, markEssay, saveFlag, saveGivenAnswer, saveProgress, submitAttempt } = await import('../attemptActions');

const announced = vi.mocked(announceExamsChanged);
const QUESTION: AttemptQuestion = { id: 'aq1', attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point: 2, answer: null, choices: null };
const ANSWER: AttemptAnswer = { id: 'ans1', attemptQuestionId: 'aq1', givenAnswer: 'Because', isCorrect: null, isFlagged: false };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(attempts.listAttemptNotificationIds).mockResolvedValue([]);
  vi.mocked(exams.deleteExam).mockResolvedValue(true);
  vi.mocked(attempts.discardUnconfirmedAttempt).mockResolvedValue(true);
  vi.mocked(attempts.finishAttempt).mockResolvedValue(true);
});

describe('exam saves and the exams change signal (baseline before the query layer)', () => {
  it('deleting an exam announces once', async () => {
    expect(await removeExam('e1')).toBe(true);
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('deleting an exam that was already gone still announces once, so a list showing it drops it', async () => {
    vi.mocked(exams.deleteExam).mockResolvedValue(false);
    expect(await removeExam('gone')).toBe(false);
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('removing an unconfirmed charge announces once', async () => {
    await removeUnconfirmedAttempt('a1');
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('starting an attempt announces once, and an attempt already started announces nothing', async () => {
    vi.mocked(attempts.startAttempt).mockResolvedValueOnce(true);
    await beginAttempt('a1');
    expect(announced).toHaveBeenCalledTimes(1);
    vi.mocked(attempts.startAttempt).mockResolvedValueOnce(false);
    await beginAttempt('a1');
    expect(announced).toHaveBeenCalledTimes(1);
  });

  it('an answer, a flag and the saved position announce nothing, so no screen re-reads per answer', async () => {
    await saveGivenAnswer(QUESTION, 'Because');
    await saveFlag('aq1', true);
    await saveProgress('a1', 3, 120);
    expect(attempts.saveAttemptAnswer).toHaveBeenCalledTimes(1);
    expect(attempts.saveAttemptFlag).toHaveBeenCalledTimes(1);
    expect(attempts.saveAttemptProgress).toHaveBeenCalledTimes(1);
    expect(announced).not.toHaveBeenCalled();
  });

  it('submitting announces once, also when the attempt was already finished', async () => {
    await submitAttempt('a1', [QUESTION], { aq1: { given: 'Because', isFlagged: false } }, 300);
    vi.mocked(attempts.finishAttempt).mockResolvedValueOnce(false);
    expect(await submitAttempt('a1', [QUESTION], {}, 300)).toBeNull();
    expect(announced).toHaveBeenCalledTimes(2);
  });

  it('marking an essay saves the verdict and the new score, then announces once', async () => {
    const summary = await markEssay('a1', [QUESTION], [ANSWER], 'aq1', true);
    expect(summary).toMatchObject({ score: 2, totalPoints: 2 });
    expect(attempts.saveEssayVerdict).toHaveBeenCalledWith({}, 'aq1', true);
    expect(attempts.saveAttemptScore).toHaveBeenCalledWith({}, 'a1', { score: 2, totalPoints: 2 });
    expect(announced).toHaveBeenCalledTimes(1);
  });

  // Changed by the query layer (spec G7): the save used to announce nothing and reach other screens only because they re-read on every focus.
  it('saving a new exam announces once, before its charge is settled (the charge outcome announces again)', async () => {
    await savePendingExam({ topicId: 't1', examName: '  Algebra  ', itemCount: 10, shuffleQuestions: true, shuffleChoices: true, schedule: null });
    expect(exams.insertChargingExam).toHaveBeenCalledTimes(1);
    expect(announced).toHaveBeenCalledTimes(1);
  });
});
