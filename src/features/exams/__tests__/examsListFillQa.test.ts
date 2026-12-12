import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus } from '@/db/records';
import type { ExamListItem, ReviewedExam } from '@/db/repositories/exams';

/**
 * QA for the Exams tab's reading (AC2, AC3, AC4): the fill loop over more than one page of 10 exams for every view that needs
 * every row, the status segments across pages for each latest-attempt state, refreshes that land mid-fill, and no
 * state set after the tab has gone. `useExamsList.test.ts` holds the build's own cases; these are the edges.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({ listExamsPage: vi.fn(), listReviewedExamsPage: vi.fn() }));
vi.mock('@/db/repositories/lastTakenReads', () => ({ listLastFinishedAtByExam: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { listExamsPage } = await import('@/db/repositories/exams');
const { listLastFinishedAtByExam } = await import('@/db/repositories/lastTakenReads');
const { announceExamsChanged } = await import('../examsChangeSignal');
const { useExamsList } = await import('../hooks/useExamsList');
const { useExamPages } = await import('../hooks/useExamPages');
const { useLastTakenDates } = await import('../hooks/useLastTakenDates');

const readPage = vi.mocked(listExamsPage);
const readLastTaken = vi.mocked(listLastFinishedAtByExam);
const lastTakenOf = (rows: readonly ReviewedExam[]): Map<string, number> => new Map(rows.map((row) => [row.examId, row.lastFinishedAt]));

/** Every latest-attempt state, in turn, so each page of 10 holds some of each. `null` is an exam with no attempt. */
const STATES: ReadonlyArray<AttemptStatus | null> = ['finished', 'in_progress', 'ready', 'scheduled', 'charging', null];

/** Exam 0 is the newest made. Its state is STATES[index % 6]. */
const makeExams = (count: number): ExamListItem[] =>
  Array.from({ length: count }, (_, index) => {
    const latestStatus = STATES[index % STATES.length];
    return {
      id: `e${String(index).padStart(3, '0')}`,
      topicId: null,
      name: `${index % 2 === 0 ? 'Numerical' : 'Verbal'} drill ${index}`,
      itemCount: 10,
      shuffleQuestions: false,
      shuffleChoices: false,
      createdAt: 1_000_000 - index * 1000,
      attemptCount: latestStatus === null ? 0 : 1,
      latestStatus,
      latestScore: latestStatus === 'finished' ? 7 : null,
      latestTotalPoints: latestStatus === 'finished' ? 10 : null,
    };
  });
const serve = (all: ExamListItem[]) => readPage.mockImplementation(async (_database, page) => all.slice(page.offset, page.offset + page.limit));
const offsetsRead = () => readPage.mock.calls.map((call) => call[1].offset);
const idsOf = (exams: readonly ExamListItem[]) => exams.map((exam) => exam.id);
const settleAll = () => settle(300);
const reviewed = (examId: string, lastFinishedAt: number): ReviewedExam => ({
  examId,
  name: examId,
  itemCount: 10,
  finishedAttemptCount: 1,
  bestFraction: 0.7,
  lastAttemptId: `${examId}-a`,
  lastScore: 7,
  lastTotalPoints: 10,
  lastFinishedAt,
});

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('status segments over 120 exams (AC3, AC4, D1)', () => {
  it.each([
    ['finished', ['finished'], 20],
    ['inProgress', ['in_progress'], 20],
    // Ready, scheduled, waiting for internet and an exam with no attempt are all "not started".
    ['notStarted', ['ready', 'scheduled', 'charging', null], 80],
  ] as const)('the %s segment reads the first 10, then pages of 50, and keeps exactly the exams whose latest attempt is %j', async (segment, states, expected) => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setStatusFilter(segment);
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10, 60, 110]);
    expect(hook.result.exams).toHaveLength(expected);
    expect(hook.result.exams.every((exam) => (states as ReadonlyArray<AttemptStatus | null>).includes(exam.latestStatus))).toBe(true);
    // Rows from the third page are in, newest made first.
    expect(hook.result.exams.some((exam) => Number(exam.id.slice(1)) >= 110)).toBe(true);
    expect(hook.result.exams.map((exam) => exam.createdAt)).toEqual([...hook.result.exams.map((exam) => exam.createdAt)].sort((a, b) => b - a));
    expect(hook.result.countText).toBe(`${expected} of 120 exams`);
    expect(hook.result.isFilling).toBe(false);
  });

  it('the segments add up to All: no exam is in two segments or in none', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const seen: string[] = [];
    for (const segment of ['notStarted', 'inProgress', 'finished'] as const) {
      hook.result.setStatusFilter(segment);
      await settleAll();
      seen.push(...idsOf(hook.result.exams));
    }
    expect(seen).toHaveLength(120);
    expect(new Set(seen).size).toBe(120);
  });
});

describe('views that need every exam, past one page (AC3)', () => {
  it('Last taken over 120 exams reads every page and the dates once, puts a taken exam from page 3 first, then the never-taken by made date', async () => {
    const all = makeExams(120);
    serve(all);
    // Every finished exam was taken; the older the exam, the more recently it was taken.
    const taken = all.filter((exam) => exam.latestStatus === 'finished').map((exam) => reviewed(exam.id, 10_000 + Number(exam.id.slice(1))));
    readLastTaken.mockResolvedValue(lastTakenOf(taken));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('lastTaken');
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10, 60, 110]);
    expect(readLastTaken).toHaveBeenCalledTimes(1);
    expect(hook.result.exams).toHaveLength(120);
    expect(hook.result.exams[0].id).toBe('e114');
    expect(idsOf(hook.result.exams.slice(0, 20))).toEqual(taken.map((item) => item.examId).reverse());
    // Never taken: newest made first.
    expect(idsOf(hook.result.exams.slice(20, 24))).toEqual(['e001', 'e002', 'e003', 'e004']);
    expect(hook.result.countText).toBe('120 exams');
  });

  it('a search, a segment and Oldest made together reach the last page and agree with each other', async () => {
    serve(makeExams(120));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSearchText('  NUMERICAL ');
    hook.result.setStatusFilter('finished');
    hook.result.setSort('oldestMade');
    await settleAll();
    // Even indexes are "Numerical"; every sixth is finished: 0, 6, ..., 114.
    expect(idsOf(hook.result.exams)).toEqual(Array.from({ length: 20 }, (_, step) => `e${String(114 - step * 6).padStart(3, '0')}`));
    expect(hook.result.countText).toBe('20 of 120 exams');
  });

  it('exactly 60 exams: a full page of 10 and a full fill page of 50 prove nothing, so it reads one more (empty) page before giving the exact count', async () => {
    serve(makeExams(60));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('oldestMade');
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10, 60]);
    expect(hook.result.exams).toHaveLength(60);
    expect(hook.result.countText).toBe('60 exams');
    expect(hook.result.isFilling).toBe(false);
  });

  it('reads one page at a time: a second page is never asked for while the first is still out', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const second = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => second.promise);
    hook.result.setStatusFilter('inProgress');
    await settleAll();
    hook.result.loadMoreOnScroll();
    hook.result.setSearchText('drill');
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10]);
    second.resolve(all.slice(10, 60));
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10, 60, 110]);
  });

  it('keeps the count line quiet while pages arrive, and announces it once settled', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const second = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => second.promise);
    hook.result.setStatusFilter('finished');
    await settleAll();
    expect(hook.result.isFilling).toBe(true);
    expect(hook.result.isCountAnnounced).toBe(false);
    second.resolve(all.slice(10, 60));
    await settleAll();
    expect(hook.result.isCountAnnounced).toBe(true);
    expect(hook.result.countSpokenText).toBe('20 of 120 exams');
  });

  it('going back to the default view mid-fill stops the fill after the page already out', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const second = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => second.promise);
    hook.result.setStatusFilter('finished');
    await settleAll();
    hook.result.setStatusFilter('all');
    await settleAll();
    expect(hook.result.isFilling).toBe(false);
    second.resolve(all.slice(10, 60));
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10]);
    expect(hook.result.exams).toHaveLength(60);
    expect(hook.result.countText).toBe('60+ exams');
  });

  it('never says "no matches" while a segment is still filling, even when the loaded pages hold none of it', async () => {
    // The first 110 rows hold no in-progress exam; the last fill page holds one.
    const all = makeExams(120).map((exam, index) => ({ ...exam, latestStatus: index === 110 ? ('in_progress' as const) : ('finished' as const) }));
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const third = deferred<ExamListItem[]>();
    readPage.mockImplementation(async (_database, page) => (page.offset === 110 ? third.promise : all.slice(page.offset, page.offset + page.limit)));
    hook.result.setStatusFilter('inProgress');
    await settleAll();
    expect(hook.result.exams).toEqual([]);
    expect(hook.result.isFilling).toBe(true);
    expect(hook.result.hasNoExams).toBe(false);
    third.resolve(all.slice(110));
    await settleAll();
    expect(idsOf(hook.result.exams)).toEqual(['e110']);
  });
});

describe('refreshes that land mid-fill', () => {
  it('coming back to the tab while a fill page is out drops that page: every exam once, none twice', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const stale = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => stale.promise);
    hook.result.setSort('oldestMade');
    await settleAll();
    // A change that lands while the tab is behind: the re-read starts when the tab is back in front, and drops the page still out.
    hook.blur();
    announceExamsChanged();
    hook.focus();
    await settleAll();
    stale.resolve(all.slice(10, 60));
    await settleAll();
    const ids = idsOf(hook.result.exams);
    expect(ids).toHaveLength(120);
    expect(new Set(ids).size).toBe(120);
    expect(hook.result.countText).toBe('120 exams');
  });

  it('an exam changed elsewhere mid-fill (a new one made) ends with every exam once, the new one included', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const stale = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => stale.promise);
    hook.result.setStatusFilter('finished');
    await settleAll();
    const newest: ExamListItem = { ...all[0], id: 'new', name: 'Made just now', createdAt: 2_000_000 };
    const withNew = [newest, ...all];
    serve(withNew);
    announceExamsChanged();
    await settleAll();
    // The page read before the change shifts by one row now: appending it would repeat e049.
    stale.resolve(all.slice(10, 60));
    await settleAll();
    const ids = idsOf(hook.result.exams);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids[0]).toBe('new');
    expect(ids).toHaveLength(21);
    expect(hook.result.countText).toBe('21 of 121 exams');
  });
});

describe('the default view, paging as it scrolls (AC5 fill error)', () => {
  it('a scroll page that fails shows the footer error and keeps the rows', async () => {
    serve(makeExams(120));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(true);
    expect(hook.result.exams).toHaveLength(10);
  });

  // Regression: `retryFill` once only cleared the error flag in the default view, so Try again loaded nothing.
  it('Try again after a failed scroll page reads that page again', async () => {
    const all = makeExams(120);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.loadMoreOnScroll();
    await settleAll();
    hook.result.retryFill();
    await settleAll();
    expect(offsetsRead()).toEqual([0, 10, 10]);
    expect(hook.result.exams).toHaveLength(20);
    expect(hook.result.hasFillFailed).toBe(false);
  });
});

describe('no state is set after the tab has gone', () => {
  it('useExamPages: the first read lands after unmount', async () => {
    const first = deferred<ExamListItem[]>();
    readPage.mockReturnValueOnce(first.promise);
    const hook = renderHook(() => useExamPages());
    hook.unmount();
    first.resolve(makeExams(3));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('useExamPages: a refresh that fails after unmount', async () => {
    serve(makeExams(3));
    const hook = renderHook(() => useExamPages());
    await settleAll();
    const refresh = deferred<ExamListItem[]>();
    readPage.mockReturnValueOnce(refresh.promise);
    announceExamsChanged();
    hook.unmount();
    refresh.reject(new Error('disk'));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('useExamPages: a scroll page that fails after unmount', async () => {
    serve(makeExams(120));
    const hook = renderHook(() => useExamPages());
    await settleAll();
    const more = deferred<ExamListItem[]>();
    readPage.mockReturnValueOnce(more.promise);
    void hook.result.loadMore();
    hook.unmount();
    more.reject(new Error('disk'));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it.each(['resolve', 'reject'] as const)('useLastTakenDates: a dates read that lands (%s) after unmount', async (outcome) => {
    const dates = deferred<Map<string, number>>();
    readLastTaken.mockReturnValueOnce(dates.promise);
    const hook = renderHook(() => useLastTakenDates(true));
    hook.unmount();
    if (outcome === 'resolve') dates.resolve(lastTakenOf([reviewed('e000', 1)]));
    else dates.reject(new Error('disk'));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('useLastTakenDates: switching away from Last taken drops a read still out', async () => {
    const dates = deferred<Map<string, number>>();
    readLastTaken.mockReturnValueOnce(dates.promise);
    let isWanted = true;
    const hook = renderHook(() => useLastTakenDates(isWanted));
    isWanted = false;
    hook.rerender();
    dates.resolve(lastTakenOf([reviewed('e000', 1)]));
    await settleAll();
    expect(hook.result.byExamId).toBeNull();
  });

  it('useExamsList: unmount while the Last taken dates are out', async () => {
    serve(makeExams(120));
    const dates = deferred<Map<string, number>>();
    readLastTaken.mockReturnValueOnce(dates.promise);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('lastTaken');
    await settleAll();
    hook.unmount();
    dates.resolve(lastTakenOf([reviewed('e000', 1)]));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
