import { describe, expect, it } from 'vitest';
import type { AttemptStatus, ExamAttempt } from '@/db/records';
import { buildExamDetailView, buildHistoryRows, countDeletableAttempts, decideFooter, decideStatusCard, findLatestAttempt, findRetakeSource, listUnconfirmedAttempts } from '../examDetailView';

const attempt = (attemptNumber: number, status: AttemptStatus, overrides: Partial<ExamAttempt> = {}): ExamAttempt => ({
  id: `a${attemptNumber}`,
  examId: 'e',
  attemptNumber,
  chargeId: `c${attemptNumber}`,
  chargeAttemptedAt: null,
  unitsCharged: 30,
  scheduledAt: null,
  remindMinutesBefore: null,
  notificationId: null,
  startedAt: null,
  finishedAt: status === 'finished' ? attemptNumber * 1000 : null,
  score: status === 'finished' ? 20 : null,
  totalPoints: status === 'finished' ? 30 : null,
  status,
  sourceAttemptId: null,
  onlyMissed: false,
  currentPosition: 0,
  elapsedSeconds: 600,
  ...overrides,
});

describe('latest and first attempt', () => {
  it('the latest is the highest number, whatever order they come in', () => {
    expect(findLatestAttempt([attempt(2, 'finished'), attempt(3, 'ready'), attempt(1, 'finished')])?.id).toBe('a3');
    expect(findLatestAttempt([])).toBeNull();
  });

  it('a retake takes its questions from attempt 1, even when the latest attempt is a missed-only retake of 5 items', () => {
    const attempts = [attempt(1, 'finished'), attempt(2, 'finished', { unitsCharged: 5, onlyMissed: true, sourceAttemptId: 'a1' }), attempt(3, 'finished', { unitsCharged: 5, onlyMissed: true })];
    const footer = decideFooter(attempts);
    expect(footer).toEqual({ kind: 'retake', sourceAttemptId: 'a1', itemCount: 30, costUnits: 30 });
  });

  it('falls back to the lowest attempt that has questions when attempt 1 is gone or not charged', () => {
    expect(findRetakeSource([attempt(2, 'finished'), attempt(3, 'finished')])?.id).toBe('a2');
    expect(findRetakeSource([attempt(1, 'charging'), attempt(2, 'finished')])?.id).toBe('a2');
    expect(findRetakeSource([attempt(1, 'charging')])).toBeNull();
  });

  it('never takes a retake from an unconfirmed attempt: it holds no questions', () => {
    expect(findRetakeSource([attempt(1, 'unconfirmed'), attempt(2, 'finished')])?.id).toBe('a2');
    expect(findRetakeSource([attempt(1, 'unconfirmed')])).toBeNull();
  });
});

describe('the footer follows the latest attempt (D1)', () => {
  it.each([
    ['in_progress', { currentPosition: 6 }, { kind: 'continue', attemptId: 'a2', questionNumber: 7, itemCount: 30 }],
    ['ready', {}, { kind: 'start', attemptId: 'a2', itemCount: 30 }],
    ['scheduled', { scheduledAt: 5 }, { kind: 'startNow', attemptId: 'a2' }],
    ['finished', {}, { kind: 'retake', sourceAttemptId: 'a1', itemCount: 30, costUnits: 30 }],
    ['charging', {}, { kind: 'none' }],
    // Nothing to continue or start in it: the footer goes by the attempt before, so the exam can be made again.
    ['unconfirmed', {}, { kind: 'retake', sourceAttemptId: 'a1', itemCount: 30, costUnits: 30 }],
  ] as const)('latest %s', (status, overrides, expected) => {
    expect(decideFooter([attempt(1, 'finished'), attempt(2, status, overrides)])).toEqual(expected);
  });

  it('an exam whose only attempt is unconfirmed has no footer', () => {
    expect(decideFooter([attempt(1, 'unconfirmed')])).toEqual({ kind: 'none' });
  });

  it('skips an unconfirmed attempt to the one before it, even when that one is still in progress', () => {
    expect(decideFooter([attempt(1, 'in_progress', { currentPosition: 2 }), attempt(2, 'unconfirmed')])).toMatchObject({ kind: 'continue', attemptId: 'a1' });
  });

  it('draws no footer for an exam with no attempt', () => {
    expect(decideFooter([])).toEqual({ kind: 'none' });
  });

  it('a retake is priced at attempt 1, one unit an item', () => {
    expect(decideFooter([attempt(1, 'finished', { unitsCharged: 8 }), attempt(2, 'finished', { unitsCharged: 3 })])).toMatchObject({ itemCount: 8, costUnits: 8 });
  });
});

describe('the card follows the latest attempt', () => {
  it.each([
    ['finished', { kind: 'finished', attemptId: 'a2', attemptNumber: 2, score: 20, totalPoints: 30, finishedAt: 2000 }],
    ['in_progress', { kind: 'inProgress', questionNumber: 1, itemCount: 30, attemptNumber: 2 }],
    ['ready', { kind: 'ready', itemCount: 30 }],
    ['scheduled', { kind: 'scheduled', scheduledAt: null }],
    ['charging', { kind: 'charging' }],
  ] as const)('latest %s', (status, expected) => {
    expect(decideStatusCard([attempt(1, 'finished'), attempt(2, status)], 99)).toEqual(expected);
  });

  it('an unconfirmed latest attempt is skipped: the card goes by the attempt before it', () => {
    expect(decideStatusCard([attempt(1, 'finished'), attempt(2, 'unconfirmed')], 99)).toMatchObject({ kind: 'finished', attemptId: 'a1' });
  });

  it('shows no status card when every attempt is unconfirmed: their own notes say it', () => {
    expect(decideStatusCard([attempt(1, 'unconfirmed')], 12)).toBeNull();
    expect(decideStatusCard([attempt(1, 'unconfirmed'), attempt(2, 'unconfirmed')], 12)).toBeNull();
    expect(buildExamDetailView({ itemCount: 12 }, [attempt(1, 'unconfirmed')])).toMatchObject({ card: null, footer: { kind: 'none' }, unconfirmed: [{ attemptId: 'a1' }] });
  });

  it('lists every unconfirmed attempt, latest or not, oldest first, and says whether removing it removes the exam', () => {
    expect(listUnconfirmedAttempts([attempt(3, 'finished'), attempt(2, 'unconfirmed'), attempt(1, 'unconfirmed'), attempt(4, 'unconfirmed')]).map((item) => item.attemptId)).toEqual(['a1', 'a2', 'a4']);
    expect(listUnconfirmedAttempts([attempt(1, 'finished'), attempt(2, 'unconfirmed')])).toEqual([{ attemptId: 'a2', removesExam: false }]);
    expect(listUnconfirmedAttempts([attempt(1, 'unconfirmed')])).toEqual([{ attemptId: 'a1', removesExam: true }]);
    expect(listUnconfirmedAttempts([attempt(1, 'finished')])).toEqual([]);
  });

  it('an exam with no attempt reads as ready, with its own item count', () => {
    expect(decideStatusCard([], 12)).toEqual({ kind: 'ready', itemCount: 12 });
  });

  it('counts the items of a missed-only attempt in progress, not of the exam', () => {
    expect(decideStatusCard([attempt(1, 'finished'), attempt(2, 'in_progress', { unitsCharged: 5, currentPosition: 2 })], 30)).toEqual({ kind: 'inProgress', questionNumber: 3, itemCount: 5, attemptNumber: 2 });
  });
});

describe('history rows and the delete count', () => {
  it('lists finished attempts only, newest first by finish time then number, each with its id', () => {
    const attempts = [
      attempt(1, 'finished', { finishedAt: 100 }),
      attempt(2, 'finished', { finishedAt: 300 }),
      attempt(3, 'finished', { finishedAt: 300 }),
      attempt(4, 'in_progress'),
      attempt(5, 'charging'),
    ];
    const rows = buildHistoryRows(attempts);
    expect(rows.map((row) => [row.attemptNumber, row.attemptId])).toEqual([[3, 'a3'], [2, 'a2'], [1, 'a1']]);
    expect(rows[0]).toMatchObject({ score: 20, totalPoints: 30, elapsedSeconds: 600 });
  });

  it('the delete count ignores an attempt still waiting for internet', () => {
    expect(countDeletableAttempts([attempt(1, 'finished'), attempt(2, 'charging')])).toBe(1);
    expect(countDeletableAttempts([attempt(1, 'charging')])).toBe(0);
  });

  it('the delete count ignores an unconfirmed attempt too: it was never made', () => {
    expect(countDeletableAttempts([attempt(1, 'finished'), attempt(2, 'unconfirmed')])).toBe(1);
    expect(countDeletableAttempts([attempt(1, 'unconfirmed')])).toBe(0);
  });

  it('the history never lists an unconfirmed attempt', () => {
    expect(buildHistoryRows([attempt(1, 'finished'), attempt(2, 'unconfirmed')]).map((row) => row.attemptId)).toEqual(['a1']);
  });

  it('builds the whole view in one go', () => {
    const view = buildExamDetailView({ itemCount: 30 }, [attempt(1, 'finished')]);
    expect(view.footer.kind).toBe('retake');
    expect(view.card?.kind).toBe('finished');
    expect(view.history).toHaveLength(1);
    expect(view.deleteAttemptCount).toBe(1);
  });
});
