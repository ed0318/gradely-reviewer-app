import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptQuestion } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';

/**
 * Which screens each exam save reaches (docs/specs/reviewer-query-layer.md, B2 tables). Held queries stand in for the
 * screens: each counts its reads, so the test shows who re-reads when a save announces, who is updated in place, and
 * who is never touched (Take and Results, G2). A screen behind a save re-reads once, when it is back in front.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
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

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { useLocalQuery } = await import('@/lib/query');
const attempts = await import('@/db/repositories/attempts');
const exams = await import('@/db/repositories/exams');
const { announceExamsChanged, EXAMS_SIGNAL_ROOTS } = await import('../examsChangeSignal');
const { removeExam, removeUnconfirmedAttempt, savePendingExam, savePendingRetake } = await import('../actions');
const { beginAttempt, markEssay, saveFlag, saveGivenAnswer, saveProgress, submitAttempt } = await import('../attemptActions');
const { useExamPages } = await import('../hooks/useExamPages');

type Key = readonly [string, ...unknown[]];
/** What the signal reaches, by screen. */
const REACHED: Record<string, Key> = {
  list: ['exams', 'list'],
  lastTaken: ['exams', 'lastTaken'],
  reviewed: ['exams', 'reviewed', { limit: 3 }],
  pendingCharges: ['exams', 'pendingCharges'],
  upNext: ['exams', 'upNext'],
  detail: ['exams', 'detail', { examId: 'e1' }],
  progress: ['progress', 'weakSpots'],
  topicSummary: ['topics', 'summary', { topicId: 't1' }],
  examChoice: ['topics', 'examChoice', { topicId: 't1' }],
  tour: ['local', 'summary', { mode: 'tour', pathname: '/' }],
};
/** What it never reaches: Take and Results (G2), and screens other signals own. */
const LEFT_ALONE: Record<string, Key> = {
  take: ['exams', 'attempt', { attemptId: 'a1' }],
  results: ['exams', 'results', { attemptId: 'a1' }],
  topicsList: ['topics', 'list', { pageSize: 10 }],
  questions: ['questions', 'list', { topicId: 't1' }],
  studyToday: ['study', 'today'],
  settings: ['settings', 'backup'],
};

const reads: Record<string, number> = {};
const mountScreens = (screens: Record<string, Key>) =>
  Object.entries(screens).map(([name, queryKey]) => {
    reads[name] = 0;
    return renderHook(() =>
      useLocalQuery({
        queryKey,
        queryFn: async () => {
          reads[name] += 1;
          return reads[name];
        },
      }),
    );
  });
const readsSinceOpen = (names: string[]) => Object.fromEntries(names.map((name) => [name, reads[name] - 1]));
const ALL = [...Object.keys(REACHED), ...Object.keys(LEFT_ALONE)];

const QUESTION: AttemptQuestion = { id: 'aq1', attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point: 2, answer: null, choices: null };
const row = (id: string): ExamListItem => ({ id, topicId: null, name: id, itemCount: 5, shuffleQuestions: false, shuffleChoices: false, createdAt: 1, attemptCount: 1, latestStatus: 'finished', latestScore: 1, latestTotalPoints: 2 });
const reachedOnce = Object.fromEntries(Object.keys(REACHED).map((name) => [name, 1]));
const notReached = Object.fromEntries(Object.keys(LEFT_ALONE).map((name) => [name, 0]));
const reachedNone = Object.fromEntries(Object.keys(REACHED).map((name) => [name, 0]));

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(attempts.listAttemptNotificationIds).mockResolvedValue([]);
  vi.mocked(exams.deleteExam).mockResolvedValue(true);
  vi.mocked(attempts.discardUnconfirmedAttempt).mockResolvedValue(true);
  vi.mocked(attempts.finishAttempt).mockResolvedValue(true);
  vi.mocked(attempts.startAttempt).mockResolvedValue(true);
});

describe('the exams signal', () => {
  it('lists the roots the spec names', () => {
    expect(EXAMS_SIGNAL_ROOTS).toEqual(['exams', 'progress', ['topics', 'summary'], ['topics', 'examChoice'], ['local', 'summary']]);
  });

  it('marks every screen it reaches and leaves Take, Results and other signals alone', async () => {
    mountScreens({ ...REACHED, ...LEFT_ALONE });
    await settle();
    announceExamsChanged();
    await settle();
    expect(readsSinceOpen(Object.keys(REACHED))).toEqual(reachedOnce);
    expect(readsSinceOpen(Object.keys(LEFT_ALONE))).toEqual(notReached);
  });

  it('screens behind wait, and each reads once when it is back in front, however many changes came', async () => {
    const hooks = mountScreens(REACHED);
    await settle();
    for (const hook of hooks) hook.blur();
    announceExamsChanged();
    announceExamsChanged();
    await settle();
    expect(readsSinceOpen(Object.keys(REACHED))).toEqual(reachedNone);
    for (const hook of hooks) hook.focus();
    await settle();
    expect(readsSinceOpen(Object.keys(REACHED))).toEqual(reachedOnce);
  });

  it('leaves a screen out when its save already updated it in place', async () => {
    mountScreens(REACHED);
    await settle();
    announceExamsChanged([['exams', 'list']]);
    await settle();
    expect(readsSinceOpen(Object.keys(REACHED))).toEqual({ ...reachedOnce, list: 0 });
  });
});

describe('each save and what it marks (every outcome of a charge included)', () => {
  const tapped = async (save: () => Promise<unknown>, expected: Record<string, number>) => {
    mountScreens({ ...REACHED, ...LEFT_ALONE });
    await settle();
    await save();
    await settle();
    expect(readsSinceOpen(ALL)).toEqual({ ...expected, ...notReached });
  };

  it('saving a new exam (the charge may still be pending offline) marks the lists, Home, the topic and the tour once', async () => {
    await tapped(() => savePendingExam({ topicId: 't1', examName: 'Algebra', itemCount: 10, shuffleQuestions: true, shuffleChoices: true, schedule: null }), reachedOnce);
  });

  it('saving a retake marks them once, and leaves Results (the screen it is saved from) alone', async () => {
    const source = { exam: buildExam({ id: 'e1' }), attempt: buildAttempt({ id: 'a1', examId: 'e1', status: 'finished' }) };
    vi.mocked(exams.getAttemptWithExam).mockResolvedValue(source);
    vi.mocked(attempts.listAttemptQuestions).mockResolvedValue([QUESTION]);
    vi.mocked(attempts.findChargingRetake).mockResolvedValue(null);
    vi.mocked(attempts.insertChargingAttempt).mockImplementation(async (_database, attempt) => attempt);
    await tapped(() => savePendingRetake({ sourceAttemptId: 'a1', mode: 'shuffled' }), reachedOnce);
  });

  it('a retake that saves nothing (one already waiting, or nothing to retake) marks nothing', async () => {
    const source = { exam: buildExam({ id: 'e1' }), attempt: buildAttempt({ id: 'a1', examId: 'e1', status: 'finished' }) };
    vi.mocked(exams.getAttemptWithExam).mockResolvedValue(source);
    vi.mocked(attempts.listAttemptQuestions).mockResolvedValue([QUESTION]);
    vi.mocked(attempts.findChargingRetake).mockResolvedValue(buildAttempt({ id: 'a2', examId: 'e1', status: 'charging', unitsCharged: 2 }));
    await tapped(() => savePendingRetake({ sourceAttemptId: 'a1', mode: 'shuffled' }), reachedNone);
  });

  it('deleting an exam updates the Exams tab in place with no read, leaves its own detail screen alone, and marks everything else it reaches', async () => {
    const { list: _list, ...others } = REACHED;
    mountScreens(others);
    vi.mocked(exams.listExamsPage).mockResolvedValue([row('e1'), row('e2')]);
    const tab = renderHook(() => useExamPages());
    await settle();
    await removeExam('e1');
    await settle();
    expect(tab.result.rows.map((item) => item.id)).toEqual(['e2']);
    expect(exams.listExamsPage).toHaveBeenCalledTimes(1);
    expect(readsSinceOpen(Object.keys(others))).toEqual({ ...Object.fromEntries(Object.keys(others).map((name) => [name, 1])), detail: 0 });
  });

  it('deleting one exam still marks the detail screen of a different exam', async () => {
    mountScreens({ detailOfOther: ['exams', 'detail', { examId: 'e2' }] });
    await settle();
    await removeExam('e1');
    await settle();
    expect(readsSinceOpen(['detailOfOther'])).toEqual({ detailOfOther: 1 });
  });

  it('removing an unconfirmed charge marks everything it reaches, the Exams tab included', async () => {
    await tapped(() => removeUnconfirmedAttempt('a1'), reachedOnce);
  });

  it('starting an attempt marks the lists and Home, and leaves Take (it is Take that started it)', async () => {
    await tapped(() => beginAttempt('a1'), reachedOnce);
  });

  it('submitting marks them once and leaves Take and Results alone', async () => {
    await tapped(() => submitAttempt('a1', [QUESTION], {}, 60), reachedOnce);
  });

  it('marking an essay marks them once and leaves Results alone: its in-place mark stands', async () => {
    await tapped(() => markEssay('a1', [QUESTION], [], 'aq1', true), reachedOnce);
  });

  it('an answer, a flag and the saved position mark nothing: no screen reads per answer', async () => {
    await tapped(async () => {
      await saveGivenAnswer(QUESTION, 'Because');
      await saveFlag('aq1', true);
      await saveProgress('a1', 1, 30);
    }, reachedNone);
  });
});
