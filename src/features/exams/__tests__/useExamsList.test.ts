import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExamListItem, ReviewedExam } from '@/db/repositories/exams';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/exams', () => ({ listExamsPage: vi.fn(), listReviewedExamsPage: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { listExamsPage, listReviewedExamsPage } = await import('@/db/repositories/exams');
const { announceExamsChanged } = await import('../examsChangeSignal');
const { useExamsList } = await import('../hooks/useExamsList');

const readPage = vi.mocked(listExamsPage);
const readReviewed = vi.mocked(listReviewedExamsPage);

/** Exam 0 is the newest. The names sort the same way, so a search for "Exam 24" matches only the last of three pages of 10. */
const makeExams = (count: number): ExamListItem[] =>
  Array.from({ length: count }, (_, index) => ({
    id: `e${String(index).padStart(3, '0')}`,
    topicId: null,
    name: `Exam ${index}`,
    itemCount: 10,
    shuffleQuestions: false,
    shuffleChoices: false,
    createdAt: 1_000_000 - index * 1000,
    attemptCount: 1,
    latestStatus: index % 2 === 0 ? 'finished' : 'ready',
    latestScore: 5,
    latestTotalPoints: 10,
  }));
const serve = (all: ExamListItem[]) => readPage.mockImplementation(async (_database, page) => all.slice(page.offset, page.offset + page.limit));
const settleAll = () => settle(200);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useExamsList: the default view', () => {
  it('reads one page of 10, newest first, and says "10+ exams" until a short page comes back', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    expect(hook.result.status).toBe('loading');
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 10, offset: 0 });
    expect(hook.result.exams).toHaveLength(10);
    expect(hook.result.exams[0].name).toBe('Exam 0');
    expect(hook.result.countText).toBe('10+ exams');
    expect(hook.result.isFilling).toBe(false);
  });

  it('reads the next page when the list scrolls to its end, and the exact count after the short page', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.exams).toHaveLength(20);
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.exams).toHaveLength(25);
    expect(hook.result.countText).toBe('25 exams');
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(3);
  });

  it('says a page is being read while a scroll page is out, keeps the count line quiet, and clears it when the page lands', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    expect(hook.result.isLoadingMore).toBe(false);
    const nextPage = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => nextPage.promise);
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.isLoadingMore).toBe(true);
    expect(hook.result.isCountAnnounced).toBe(false);
    nextPage.resolve(all.slice(10, 20));
    await settleAll();
    expect(hook.result.isLoadingMore).toBe(false);
    expect(hook.result.isCountAnnounced).toBe(true);
  });

  it('a failed scroll page stops the "loading" line and shows Try again instead', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.isLoadingMore).toBe(false);
    expect(hook.result.hasFillFailed).toBe(true);
  });

  it('coming back keeps the loaded count: one read of rows 0 to 20, not a return to the first page', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.loadMoreOnScroll();
    await settleAll();
    readPage.mockClear();
    // An exam changed while the tab was behind: the re-read waits for the tab to come back to the front.
    hook.blur();
    announceExamsChanged();
    await settleAll();
    expect(readPage).not.toHaveBeenCalled();
    hook.focus();
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 20, offset: 0 });
    expect(hook.result.exams).toHaveLength(20);
  });

  it('says there is no exam at all for an empty phone', async () => {
    serve([]);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    expect(hook.result.hasNoExams).toBe(true);
  });

  it('says error when the first read fails, and retry reads again', async () => {
    readPage.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    expect(hook.result.status).toBe('error');
    serve(makeExams(3));
    hook.result.retry();
    expect(hook.result.status).toBe('loading');
    await settleAll();
    expect(hook.result.status).toBe('ready');
    expect(hook.result.exams).toHaveLength(3);
  });

  it('a scroll page that fails shows Try again, and Try again reads that page again', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(true);
    expect(hook.result.exams).toHaveLength(10);
    serve(all);
    hook.result.retryFill();
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(false);
    expect(hook.result.exams).toHaveLength(20);
  });
});

describe('useExamsList: views that need every exam', () => {
  it('Oldest made reads the rest by itself, in pages of 50 after the 10 of the scroll, and orders them oldest first', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('oldestMade');
    await settleAll();
    expect(readPage.mock.calls.map((call) => call[1])).toEqual([
      { limit: 10, offset: 0 },
      { limit: 50, offset: 10 },
    ]);
    expect(hook.result.exams).toHaveLength(25);
    expect(hook.result.exams[0].name).toBe('Exam 24');
    expect(hook.result.exams[24].name).toBe('Exam 0');
    expect(hook.result.countText).toBe('25 exams');
    expect(hook.result.isFilling).toBe(false);
  });

  it('a fill after scrolling continues from the rows already loaded: 10-row scroll pages, then 50-row fill pages, no gap and no repeat', async () => {
    serve(makeExams(130));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.loadMoreOnScroll();
    await settleAll();
    expect(hook.result.exams).toHaveLength(20);
    hook.result.setStatusFilter('finished');
    await settleAll();
    expect(readPage.mock.calls.map((call) => call[1])).toEqual([
      { limit: 10, offset: 0 },
      { limit: 10, offset: 10 },
      { limit: 50, offset: 20 },
      { limit: 50, offset: 70 },
      { limit: 50, offset: 120 },
    ]);
    expect(hook.result.exams).toHaveLength(65);
    expect(new Set(hook.result.exams.map((exam) => exam.id)).size).toBe(65);
    expect(hook.result.countText).toBe('65 of 130 exams');
  });

  it('a search finds a name on the last page and never reports "nothing matches" while pages are still coming', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const secondPage = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => secondPage.promise);
    hook.result.setSearchText('exam 24');
    await settleAll();
    // Nothing loaded matches yet, but the rest is on its way: the screen must show the spinner, not "no matches".
    expect(hook.result.exams).toEqual([]);
    expect(hook.result.isFilling).toBe(true);
    expect(hook.result.hasNoExams).toBe(false);
    expect(hook.result.countText).toBe('0 of 10+ exams');
    secondPage.resolve(all.slice(10, 60));
    await settleAll();
    expect(hook.result.exams.map((exam) => exam.name)).toEqual(['Exam 24']);
    expect(hook.result.isFilling).toBe(false);
    expect(hook.result.countText).toBe('1 of 25 exams');
  });

  it('typing never reads: the search runs on what is loaded', async () => {
    serve(makeExams(8));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSearchText('exam 1');
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(hook.result.exams.length).toBeGreaterThan(0);
  });

  it('the Finished segment narrows the rows and fills the rest', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setStatusFilter('finished');
    await settleAll();
    expect(hook.result.exams).toHaveLength(13);
    expect(hook.result.countText).toBe('13 of 25 exams');
  });

  it('a page that fails stops the fill and keeps the rows; Try again finishes it', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.setSort('oldestMade');
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(true);
    expect(hook.result.isFilling).toBe(false);
    expect(hook.result.exams).toHaveLength(10);
    const callsWhenStopped = readPage.mock.calls.length;
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(callsWhenStopped);

    serve(all);
    hook.result.retryFill();
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(false);
    expect(hook.result.exams).toHaveLength(25);
  });

  it('a fill that fails while a search is typed does not say "nothing matches": it says it could not read the rest', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    readPage.mockRejectedValueOnce(new Error('disk'));
    hook.result.setSearchText('exam 24');
    await settleAll();
    expect(hook.result.exams).toEqual([]);
    expect(hook.result.hasFillFailed).toBe(true);
    expect(hook.result.isFilling).toBe(false);
  });

  it('a refresh on focus re-reads what is loaded (plus one, to prove it is all) in one call and replaces the rows in place', async () => {
    serve(makeExams(25));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('oldestMade');
    await settleAll();
    expect(hook.result.exams).toHaveLength(25);
    readPage.mockClear();
    hook.blur();
    announceExamsChanged();
    hook.focus();
    await settleAll();
    expect(readPage).toHaveBeenCalledTimes(1);
    expect(readPage).toHaveBeenCalledWith(expect.anything(), { limit: 26, offset: 0 });
    expect(hook.result.exams).toHaveLength(25);
    expect(hook.result.countText).toBe('25 exams');
  });

  it('an exam deleted elsewhere drops out at the next refresh', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('oldestMade');
    await settleAll();
    expect(hook.result.exams).toHaveLength(25);
    serve(all.slice(1));
    announceExamsChanged();
    await settleAll();
    expect(hook.result.exams).toHaveLength(24);
    expect(hook.result.exams.some((exam) => exam.name === 'Exam 0')).toBe(false);
  });

  it('sets no state after the screen has gone, mid-fill', async () => {
    const all = makeExams(25);
    serve(all);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    const secondPage = deferred<ExamListItem[]>();
    readPage.mockImplementationOnce(() => secondPage.promise);
    hook.result.setSort('oldestMade');
    await settleAll();
    hook.unmount();
    secondPage.resolve(all.slice(10, 60));
    await settleAll();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(readPage).toHaveBeenCalledTimes(2);
  });
});

describe('useExamsList: Last taken', () => {
  const reviewed = (examId: string, lastFinishedAt: number): ReviewedExam => ({ examId, name: examId, itemCount: 10, finishedAttemptCount: 1, bestFraction: 1, lastAttemptId: 'a', lastScore: 1, lastTotalPoints: 1, lastFinishedAt });

  it('reads the taken dates only while this order is on, then taken exams come first by finish time, then the rest by made time', async () => {
    serve(makeExams(5));
    readReviewed.mockResolvedValue([reviewed('e003', 900), reviewed('e001', 500)]);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    expect(readReviewed).not.toHaveBeenCalled();
    expect(hook.result.lastTakenById).toBeNull();
    hook.result.setSort('lastTaken');
    await settleAll();
    expect(readReviewed).toHaveBeenCalledTimes(1);
    expect(hook.result.exams.map((exam) => exam.id)).toEqual(['e003', 'e001', 'e000', 'e002', 'e004']);
    expect(hook.result.lastTakenById?.get('e003')).toBe(900);
  });

  it('shows no rows, only the spinner, until the dates have been read', async () => {
    serve(makeExams(3));
    const dates = deferred<ReviewedExam[]>();
    readReviewed.mockReturnValue(dates.promise);
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('lastTaken');
    await settleAll();
    expect(hook.result.exams).toEqual([]);
    expect(hook.result.isFilling).toBe(true);
    dates.resolve([]);
    await settleAll();
    expect(hook.result.exams).toHaveLength(3);
    expect(hook.result.isFilling).toBe(false);
  });

  it('a dates read that fails says so, and Try again reads it again', async () => {
    serve(makeExams(3));
    readReviewed.mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useExamsList());
    await settleAll();
    hook.result.setSort('lastTaken');
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(true);
    expect(hook.result.isFilling).toBe(false);
    readReviewed.mockResolvedValue([reviewed('e002', 10)]);
    hook.result.retryFill();
    await settleAll();
    expect(hook.result.hasFillFailed).toBe(false);
    expect(hook.result.exams[0].id).toBe('e002');
  });
});
