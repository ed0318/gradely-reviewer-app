import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';
import type { ExamListItem, ReviewedExam } from '@/db/repositories/exams';
import { buildAttempt, buildExam } from '@/db/testing/fixtures';

/**
 * The spec's per-hook rules for B2 (docs/specs/reviewer-query-layer.md): the key, one read on open, none on a plain
 * refocus (Up next: one), a stale mark waits for the screen to be in front, a save shows in place with no read,
 * `STALE` gives one re-read, and an unmounted screen sets nothing. Table-driven: one row per hook.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({
  listExamsPage: vi.fn(),
  listReviewedExamsPage: vi.fn(),
  getAttemptWithExam: vi.fn(),
  countExamAttempts: vi.fn(async () => 1),
  countExamsByTopic: vi.fn(async () => 0),
}));
vi.mock('@/db/repositories/attempts', () => ({
  findUpNextAttempt: vi.fn(),
  countChargingAttempts: vi.fn(),
  findBestOtherFinishedAttempt: vi.fn(async () => null),
  findPreviousFinishedAttempt: vi.fn(async () => null),
}));
vi.mock('@/db/repositories/questions', () => ({ countQuestionsByTopic: vi.fn(async () => 5) }));
vi.mock('@/db/repositories/topics', () => ({ getTopic: vi.fn() }));
vi.mock('@/db/repositories/lastTakenReads', () => ({ listLastFinishedAtByExam: vi.fn() }));
vi.mock('@/db/repositories/examTopicChoiceReads', () => ({ findDefaultExamTopicId: vi.fn() }));
vi.mock('../attemptActions', () => ({ beginAttempt: vi.fn(), readAttemptContent: vi.fn(), markEssay: vi.fn() }));
vi.mock('../actions', () => ({ removeExam: vi.fn(async () => true), savePendingRetake: vi.fn(), retryPendingCharges: vi.fn() }));
vi.mock('../hooks/useChargeFlow', () => ({ useChargeFlow: () => ({ state: { kind: 'idle' }, isBusy: false, begin: vi.fn(), dismiss: vi.fn(), retry: vi.fn() }) }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('@/features/exams/hooks/useSpendConfirmation', () => import('@/testing/spendConfirmationStub'));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { invalidateQueries, updateQueryData, STALE } = await import('@/lib/query');
const exams = await import('@/db/repositories/exams');
const attempts = await import('@/db/repositories/attempts');
const topics = await import('@/db/repositories/topics');
const lastTakenReads = await import('@/db/repositories/lastTakenReads');
const attemptActions = await import('../attemptActions');
const { removeExamFromList } = await import('../cache');
const { examsQueryKeys } = await import('../examsQueryKeys');
const { useExamPages } = await import('../hooks/useExamPages');
const { useLastTakenDates } = await import('../hooks/useLastTakenDates');
const { useContinueReviewing } = await import('../hooks/useContinueReviewing');
const { usePendingCharges } = await import('../hooks/usePendingCharges');
const { useExamTopic } = await import('../hooks/useExamTopic');
const { useAttemptToTake } = await import('../hooks/useAttemptToTake');
const { useResults } = await import('../hooks/useResults');
const { useUpNext } = await import('@/features/account/hooks/useUpNext');

const EXAM_ROW = (id: string): ExamListItem => ({ id, topicId: null, name: id, itemCount: 5, shuffleQuestions: false, shuffleChoices: false, createdAt: 1, attemptCount: 1, latestStatus: 'finished', latestScore: 1, latestTotalPoints: 2 });
const REVIEWED: ReviewedExam = { examId: 'e1', name: 'Algebra', itemCount: 5, finishedAttemptCount: 1, bestFraction: 1, lastAttemptId: 'a1', lastScore: 5, lastTotalPoints: 5, lastFinishedAt: 100 };
const QUESTION: AttemptQuestion = { id: 'aq1', attemptId: 'a1', position: 1, type: 'essay', question: 'Explain', point: 2, answer: null, choices: null };
const ANSWER: AttemptAnswer = { id: 'ans1', attemptQuestionId: 'aq1', givenAnswer: 'Because', isCorrect: null, isFlagged: false };
const FOUND = (status: 'in_progress' | 'finished') => ({ exam: buildExam({ id: 'e1' }), attempt: buildAttempt({ id: 'a1', examId: 'e1', status }) });

type Row = {
  name: string;
  /** The key the hook holds, as a screen's invalidation would name it. */
  key: readonly unknown[];
  mount: () => ReturnType<typeof renderHook>;
  /** How many times the hook's own read ran. */
  reads: () => number;
  /** A read for the hook to be held at: set before each test. */
  arm: () => void;
  /** Reads again on every refocus, as a clock-dependent query does. */
  isAlways?: boolean;
};

const mocked = {
  page: vi.mocked(exams.listExamsPage),
  reviewed: vi.mocked(exams.listReviewedExamsPage),
  lastTaken: vi.mocked(lastTakenReads.listLastFinishedAtByExam),
  attempt: vi.mocked(exams.getAttemptWithExam),
  upNext: vi.mocked(attempts.findUpNextAttempt),
  pending: vi.mocked(attempts.countChargingAttempts),
  topic: vi.mocked(topics.getTopic),
};
const calls = (fn: { mock: { calls: unknown[] } }) => () => fn.mock.calls.length;

const ROWS: Row[] = [
  { name: 'useExamPages', key: ['exams', 'list'], mount: () => renderHook(() => useExamPages()), reads: calls(mocked.page), arm: () => mocked.page.mockResolvedValue([EXAM_ROW('e1'), EXAM_ROW('e2')]) },
  { name: 'useLastTakenDates', key: ['exams', 'lastTaken'], mount: () => renderHook(() => useLastTakenDates(true)), reads: calls(mocked.lastTaken), arm: () => mocked.lastTaken.mockResolvedValue(new Map([[REVIEWED.examId, REVIEWED.lastFinishedAt]])) },
  { name: 'useContinueReviewing', key: ['exams', 'reviewed', { limit: 3 }], mount: () => renderHook(() => useContinueReviewing(3)), reads: calls(mocked.reviewed), arm: () => mocked.reviewed.mockResolvedValue([REVIEWED]) },
  { name: 'usePendingCharges', key: ['exams', 'pendingCharges'], mount: () => renderHook(() => usePendingCharges()), reads: calls(mocked.pending), arm: () => mocked.pending.mockResolvedValue(2) },
  { name: 'useUpNext', key: ['exams', 'upNext'], isAlways: true, mount: () => renderHook(() => useUpNext()), reads: calls(mocked.upNext), arm: () => mocked.upNext.mockResolvedValue(null) },
  {
    name: 'useExamTopic',
    key: ['topics', 'examChoice', { topicId: 't1' }],
    mount: () => renderHook(() => useExamTopic('t1', vi.fn())),
    reads: calls(mocked.topic),
    arm: () => mocked.topic.mockResolvedValue({ id: 't1', title: 'Algebra' } as Awaited<ReturnType<typeof topics.getTopic>>),
  },
  { name: 'useAttemptToTake', key: ['exams', 'attempt', { attemptId: 'a1' }], mount: () => renderHook(() => useAttemptToTake('a1', 0)), reads: calls(mocked.attempt), arm: () => mocked.attempt.mockResolvedValue(FOUND('in_progress')) },
  { name: 'useResults', key: ['exams', 'results', { attemptId: 'a1' }], mount: () => renderHook(() => useResults('a1')), reads: calls(mocked.attempt), arm: () => mocked.attempt.mockResolvedValue(FOUND('finished')) },
];

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  for (const fn of Object.values(mocked)) fn.mockReset();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  vi.mocked(attemptActions.readAttemptContent).mockResolvedValue({ questions: [QUESTION], answers: [ANSWER] });
});

describe.each(ROWS)('$name', (row) => {
  beforeEach(() => row.arm());

  it('reads once on open', async () => {
    row.mount();
    await settle();
    expect(row.reads()).toBe(1);
  });

  it('is the query under its key: invalidating that key reads again, another key does not', async () => {
    row.mount();
    await settle();
    invalidateQueries(['exams', 'somethingElse']);
    await settle();
    expect(row.reads()).toBe(1);
    invalidateQueries(row.key as [string, ...unknown[]]);
    await settle();
    expect(row.reads()).toBe(2);
  });

  it(row.isAlways ? 'reads again each time it comes back to the front' : 'reads nothing when it comes back to the front with nothing stale', async () => {
    const hook = row.mount();
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(row.reads()).toBe(row.isAlways ? 2 : 1);
  });

  it('waits behind another screen when marked stale, then reads exactly once however many marks came', async () => {
    const hook = row.mount();
    await settle();
    hook.blur();
    invalidateQueries(row.key as [string, ...unknown[]]);
    invalidateQueries(row.key[0] as string);
    await settle();
    expect(row.reads()).toBe(1);
    hook.focus();
    await settle();
    expect(row.reads()).toBe(2);
  });

  it('STALE from an updater gives one re-read', async () => {
    row.mount();
    await settle();
    updateQueryData(row.key as [string, ...unknown[]], () => STALE);
    await settle();
    expect(row.reads()).toBe(2);
  });

  it('sets nothing and nothing is left running when it closes while its read is out', async () => {
    const pending = deferred<never>();
    const hook = (() => {
      // Hold the first read open by making the arm's mock return a promise the test settles by hand.
      row.arm();
      const fn = [mocked.page, mocked.reviewed, mocked.lastTaken, mocked.attempt, mocked.upNext, mocked.pending, mocked.topic].find((candidate) => candidate.getMockImplementation() !== undefined);
      fn?.mockReturnValueOnce(pending.promise as never);
      return row.mount();
    })();
    hook.unmount();
    pending.reject(new Error('late'));
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('saves that show in place, with no read', () => {
  it('a deleted exam leaves the Exams tab rows with no read', async () => {
    mocked.page.mockResolvedValue([EXAM_ROW('e1'), EXAM_ROW('e2'), EXAM_ROW('e3')]);
    const hook = renderHook(() => useExamPages());
    await settle();
    updateQueryData(examsQueryKeys.list, removeExamFromList('e2'));
    await settle();
    expect(hook.result.rows.map((row) => row.id)).toEqual(['e1', 'e3']);
    expect(hook.result.isComplete).toBe(true);
    expect(mocked.page).toHaveBeenCalledTimes(1);
  });

  it('a delete while a page is out is marked stale instead, so the rows are not shifted under the page', async () => {
    mocked.page.mockResolvedValueOnce(Array.from({ length: 10 }, (_, index) => EXAM_ROW(`e${index}`)));
    const hook = renderHook(() => useExamPages());
    await settle();
    const more = deferred<ExamListItem[]>();
    mocked.page.mockReturnValueOnce(more.promise);
    void hook.result.loadMore();
    await settle();
    mocked.page.mockResolvedValue(Array.from({ length: 9 }, (_, index) => EXAM_ROW(`e${index + 1}`)));
    updateQueryData(examsQueryKeys.list, removeExamFromList('e0'));
    await settle();
    expect(hook.result.rows).toHaveLength(9);
    expect(mocked.page).toHaveBeenCalledTimes(3);
  });

  it('the pending count set by Try again shows with no read', async () => {
    mocked.pending.mockResolvedValue(2);
    const hook = renderHook(() => usePendingCharges());
    await settle();
    updateQueryData<number>(examsQueryKeys.pendingCharges, () => 1);
    await settle();
    expect(hook.result.count).toBe(1);
    expect(mocked.pending).toHaveBeenCalledTimes(1);
  });

  it('an essay mark shows with no read, and the score follows', async () => {
    mocked.attempt.mockResolvedValue(FOUND('finished'));
    vi.mocked(attemptActions.markEssay).mockResolvedValue({ score: 2, totalPoints: 2, pendingCount: 0 });
    const hook = renderHook(() => useResults('a1'));
    await settle();
    hook.result.markEssay('aq1', true);
    await settle();
    expect(mocked.attempt).toHaveBeenCalledTimes(1);
    expect(hook.result.summary).toMatchObject({ score: 2, totalPoints: 2 });
    expect(hook.result.state).toMatchObject({ status: 'ready', attempt: { score: 2, totalPoints: 2 }, answers: [{ isCorrect: true }] });
  });
});

describe('Take and Results', () => {
  it('Take: a screen closed before its attempt is read never starts it', async () => {
    const pending = deferred<ReturnType<typeof FOUND>>();
    mocked.attempt.mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useAttemptToTake('a1', 0));
    hook.unmount();
    pending.resolve({ ...FOUND('in_progress'), attempt: buildAttempt({ id: 'a1', examId: 'e1', status: 'ready' }) });
    await settle();
    expect(attemptActions.beginAttempt).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('Take: Try again (the screen counts up) reads once more, and no other change does', async () => {
    mocked.attempt.mockRejectedValueOnce(new Error('disk'));
    let tries = 0;
    const hook = renderHook(() => useAttemptToTake('a1', tries));
    await settle();
    expect(hook.result).toEqual({ status: 'error' });
    mocked.attempt.mockResolvedValue(FOUND('in_progress'));
    tries = 1;
    hook.rerender();
    await settle();
    expect(mocked.attempt).toHaveBeenCalledTimes(2);
    expect(hook.result.status).toBe('ready');
    hook.rerender();
    await settle();
    expect(mocked.attempt).toHaveBeenCalledTimes(2);
  });

  it('Results: Try again shows the spinner, then the results', async () => {
    mocked.attempt.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useResults('a1'));
    await settle();
    expect(hook.result.state.status).toBe('error');
    mocked.attempt.mockResolvedValue(FOUND('finished'));
    hook.result.retry();
    expect(hook.result.state.status).toBe('loading');
    await settle();
    expect(hook.result.state.status).toBe('ready');
  });
});

describe('New exam topic', () => {
  const onLoaded = vi.fn();
  const TOPIC = (title: string) => ({ id: 't1', title, templateId: null }) as Awaited<ReturnType<typeof topics.getTopic>>;

  it('tells the form once per topic, and again only when its question count changes', async () => {
    onLoaded.mockClear();
    mocked.topic.mockResolvedValue(TOPIC('Algebra'));
    const hook = renderHook(() => useExamTopic('t1', onLoaded));
    await settle();
    expect(onLoaded).toHaveBeenCalledTimes(1);
    // An exam was saved from it: the exam count moves, the form is left alone.
    vi.mocked(exams.countExamsByTopic).mockResolvedValueOnce(1);
    invalidateQueries(['topics', 'examChoice']);
    await settle();
    expect(onLoaded).toHaveBeenCalledTimes(1);
    expect(hook.result.state).toMatchObject({ status: 'ready', topic: { examCount: 1 } });
    // Questions were added elsewhere: the form follows.
    const { countQuestionsByTopic } = await import('@/db/repositories/questions');
    vi.mocked(countQuestionsByTopic).mockResolvedValueOnce(9);
    invalidateQueries(['topics', 'examChoice']);
    await settle();
    expect(onLoaded).toHaveBeenCalledTimes(2);
  });

  it('choosing another topic reads it, and the old one stays on screen until it lands', async () => {
    mocked.topic.mockImplementation(async (_database, id) => TOPIC(id));
    const hook = renderHook(() => useExamTopic('t1', vi.fn()));
    await settle();
    hook.result.choose('t2');
    expect(hook.result.state.status).toBe('ready');
    await settle();
    expect(mocked.topic).toHaveBeenCalledTimes(2);
  });

  it('says empty with no topic at all, and error with Try again showing loading', async () => {
    mocked.topic.mockResolvedValue(null);
    const empty = renderHook(() => useExamTopic(undefined, vi.fn()));
    await settle();
    expect(empty.result.state).toEqual({ status: 'empty' });
    mocked.topic.mockRejectedValueOnce(new Error('disk'));
    const failed = renderHook(() => useExamTopic('t1', vi.fn()));
    await settle();
    expect(failed.result.state).toEqual({ status: 'error' });
    failed.result.retry();
    expect(failed.result.state).toEqual({ status: 'loading' });
  });
});
