import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MostMissedQuestion } from '../weakSpots';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { useWeakSpotsFolds } = await import('../hooks/useWeakSpotsFolds');
const { useMostMissedGroups } = await import('../hooks/useMostMissedGroups');
const { useKeepFoldInView } = await import('../hooks/useKeepFoldInView');

afterEach(() => cleanupHooks());

describe('useWeakSpotsFolds', () => {
  it('starts with every fold closed and on its first page', () => {
    const { result } = renderHook(() => useWeakSpotsFolds());
    expect(result.openFolds).toEqual({ topics: false, types: false, missed: false });
    expect(result.pageIndexes).toEqual({ topics: 0, types: 0, missed: 0 });
  });

  it('opens and closes folds on their own, without touching the others', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    hook.result.setFoldOpen('topics', true);
    hook.result.setFoldOpen('missed', true);
    hook.result.setFoldOpen('topics', false);
    expect(hook.result.openFolds).toEqual({ topics: false, types: false, missed: true });
  });

  it('turns the page of one fold at a time, and never below the first', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    hook.result.setFoldOpen('topics', true);
    hook.result.setPageIndex('topics', 2);
    expect(hook.result.pageIndexes).toEqual({ topics: 2, types: 0, missed: 0 });
    hook.result.setPageIndex('topics', -1);
    expect(hook.result.pageIndexes.topics).toBe(0);
  });

  it('keeps the page while a fold stays open, and while another fold opens or closes', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    hook.result.setFoldOpen('missed', true);
    hook.result.setPageIndex('missed', 3);
    hook.result.setFoldOpen('topics', true);
    hook.result.setFoldOpen('topics', false);
    expect(hook.result.pageIndexes.missed).toBe(3);
  });

  it('puts a fold back on page 1 once it has been collapsed and opened again', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    hook.result.setFoldOpen('missed', true);
    hook.result.setPageIndex('missed', 3);
    hook.result.setFoldOpen('missed', false);
    hook.result.setFoldOpen('missed', true);
    expect(hook.result.pageIndexes.missed).toBe(0);
  });

  it('puts every page back on 1 for a filter change and leaves the open folds open', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    hook.result.setFoldOpen('topics', true);
    hook.result.setFoldOpen('missed', true);
    hook.result.setPageIndex('topics', 2);
    hook.result.setPageIndex('missed', 3);
    hook.result.resetPages();
    expect(hook.result.pageIndexes).toEqual({ topics: 0, types: 0, missed: 0 });
    expect(hook.result.openFolds).toEqual({ topics: true, types: false, missed: true });
  });

  it('keeps its setters stable so a memoized fold does not redraw', () => {
    const hook = renderHook(() => useWeakSpotsFolds());
    const { setFoldOpen, setPageIndex, resetPages } = hook.result;
    hook.result.setFoldOpen('topics', true);
    expect(hook.result.setFoldOpen).toBe(setFoldOpen);
    expect(hook.result.setPageIndex).toBe(setPageIndex);
    expect(hook.result.resetPages).toBe(resetPages);
  });
});

describe('useMostMissedGroups', () => {
  const ranked: MostMissedQuestion[] = Array.from({ length: 12 }, (_, index) => ({
    key: `k${index}`,
    questionText: `Q${index}`,
    type: 'identification' as const,
    topicTitle: null,
    examName: index % 3 === 0 ? 'Quiz 4' : 'Quiz 2',
    examId: index % 3 === 0 ? 'exam-4' : 'exam-2',
    missedCount: 2,
    seenCount: 2,
    lastMissedAt: index % 3 === 0 ? 4 : 2,
    retake: { sourceAttemptId: index % 3 === 0 ? 'b' : 'a', itemCount: 3, costUnits: 3 },
  }));
  const keysOnPage = (pageIndex: number) => renderHook(() => useMostMissedGroups(ranked, pageIndex)).result.shownGroups.map((group) => group.questions.map((item) => item.key));

  it('shows five questions to a page, grouped by exam within the page', () => {
    expect(keysOnPage(0)).toEqual([
      ['k0', 'k3'],
      ['k1', 'k2', 'k4'],
    ]);
    expect(keysOnPage(1)).toEqual([
      ['k5', 'k7', 'k8'],
      ['k6', 'k9'],
    ]);
  });

  it('ends on a partial last page', () => {
    expect(keysOnPage(2)).toEqual([['k10', 'k11']]);
  });

  it('reports the paging, the exams of the whole list and the first group of the whole list', () => {
    const { result } = renderHook(() => useMostMissedGroups(ranked, 1));
    expect(result.paging).toMatchObject({ pageIndex: 1, pageCount: 3, rangeText: '6–10 of 12', hasPrevious: true, hasNext: true });
    expect(result.examCount).toBe(2);
    expect(result.firstGroup?.sourceAttemptId).toBe('b');
  });

  it('pulls a page past the end back to the last page', () => {
    expect(renderHook(() => useMostMissedGroups(ranked, 9)).result.paging.pageIndex).toBe(2);
  });

  it('has no groups and no first group when nothing was missed', () => {
    const { result } = renderHook(() => useMostMissedGroups([], 0));
    expect(result.shownGroups).toEqual([]);
    expect(result.firstGroup).toBeUndefined();
    expect(result.paging).toMatchObject({ pageCount: 1, rangeText: '0 of 0' });
  });
});

describe('useKeepFoldInView', () => {
  const setup = () => {
    const hook = renderHook(() => useKeepFoldInView());
    const scrollTo = vi.fn();
    hook.result.scrollRef.current = { scrollTo } as never;
    hook.result.onFoldLayout('missed', 400);
    const scrollTop = (y: number) => hook.result.onScroll({ nativeEvent: { contentOffset: { x: 0, y } } } as never);
    return { hook, scrollTo, scrollTop };
  };

  it('does not move the scroll while the fold header is still on screen', () => {
    const { hook, scrollTo, scrollTop } = setup();
    scrollTop(120);
    hook.result.keepFoldInView('missed');
    expect(scrollTo).not.toHaveBeenCalled();
  });

  it('goes back to the header, a little below the top, once it has been scrolled past', () => {
    const { hook, scrollTo, scrollTop } = setup();
    scrollTop(650);
    hook.result.keepFoldInView('missed');
    expect(scrollTo).toHaveBeenCalledWith({ y: 392, animated: false });
  });

  it('does nothing for a fold whose place is not known', () => {
    const { hook, scrollTo, scrollTop } = setup();
    scrollTop(650);
    hook.result.keepFoldInView('topics');
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
