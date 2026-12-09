import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MissedTypeRow, MostMissedQuestion, TopicTrend, WeakSpots } from '../weakSpots';

/**
 * Weak spots v2 pager at the edges, as WeakSpotsContent wires it: exact page sizes, the last
 * partial page, the most-missed limit, a refresh that shrinks a list under a later page, the
 * reset when a fold is opened again, the summary while another page shows, and the scroll
 * back to a fold header on a page turn. The sections are stand-ins; their props are read back.
 */

const screen = vi.hoisted(() => ({ fontScale: 1 }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), useWindowDimensions: () => ({ width: 390, height: 844, fontScale: screen.fontScale, scale: 3 }) }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
const stub = (name: string) => ({ [name]: Object.assign(() => null, { displayName: name }) });
vi.mock('../components/TopicTrendsSection', () => stub('TopicTrendsSection'));
vi.mock('../components/TopicTrendRow', () => stub('TopicTrendRow'));
vi.mock('../components/MissedTypesSection', () => stub('MissedTypesSection'));
vi.mock('../components/MostMissedSection', () => stub('MostMissedSection'));
vi.mock('../components/WeakSpotsFold', () => stub('WeakSpotsFold'));
vi.mock('../components/WeakSpotsSummary', () => stub('WeakSpotsSummary'));
vi.mock('../components/WeakSpotsGoalsLink', () => stub('WeakSpotsGoalsLink'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { WeakSpotsContent } = await import('../components/WeakSpotsContent');
const { useWeakSpotsFolds } = await import('../hooks/useWeakSpotsFolds');
const { useKeepFoldInView } = await import('../hooks/useKeepFoldInView');
const { MOST_MISSED_LIMIT } = await import('../weakSpots');

const TYPE: MissedTypeRow = { type: 'identification', missed: 3, judged: 10, missPercent: 30 };
const trend = (id: string): TopicTrend => ({ topicId: id, title: `Topic ${id}`, percents: [50], latestPercent: 50, firstPercent: 50, tryCount: 1 });
const topicsOf = (count: number) => Array.from({ length: count }, (_, index) => trend(`t${index + 1}`));

/** `count` ranked questions; `attemptOf` says which attempt each was last missed in. */
const questionsOf = (count: number, attemptOf: (index: number) => string = () => 'a'): MostMissedQuestion[] =>
  Array.from({ length: count }, (_, index) => ({
    key: `k${index + 1}`,
    questionText: `Question ${index + 1}`,
    type: 'identification',
    topicTitle: 'Algebra basics',
    examName: `Exam ${attemptOf(index)}`,
    missedCount: 2,
    seenCount: 2,
    lastMissedAt: 1,
    source: { attemptId: attemptOf(index), missedItemCount: 6 },
  }));

type FoldProps = { foldKey: 'topics' | 'types' | 'missed'; isOpen: boolean; onToggle: (key: string, isOpen: boolean) => void; onLayoutTop: (key: string, top: number) => void };
type MissedProps = { groups: Array<{ sourceAttemptId: string; questions: MostMissedQuestion[] }>; paging: { pageIndex: number; pageCount: number; rangeText: string; hasNext: boolean; hasPrevious: boolean }; onPageChange: (index: number) => void };
type TopicsProps = { topics: TopicTrend[]; pageIndex: number; onPageChange: (index: number) => void };

/** WeakSpotsContent over content a test can swap, as a refresh does. */
function drawContent(initial: Partial<WeakSpots>) {
  let content: WeakSpots = { attemptCount: 30, missedItemCount: 5, judgedItemCount: 10, missPercent: 50, topics: [], types: [TYPE], mostMissed: [], ...initial };
  // The view owns the scroll; the content is handed its fold helpers.
  let scroll!: ReturnType<typeof useKeepFoldInView>;
  const hook = renderHook(() => {
    scroll = useKeepFoldInView();
    return WeakSpotsContent({ weakSpots: content, topicTitle: null, folds: useWeakSpotsFolds(), scroll });
  });
  const fold = (key: FoldProps['foldKey']) => allNamed(hook.result, 'WeakSpotsFold').map((element) => element.props as unknown as FoldProps).find((props) => props.foldKey === key);
  return {
    hook,
    fold,
    missed: () => allNamed(hook.result, 'MostMissedSection')[0]?.props as unknown as MissedProps,
    shownKeys: () => (allNamed(hook.result, 'MostMissedSection')[0]?.props as unknown as MissedProps).groups.flatMap((group) => group.questions.map((question) => question.key)),
    topics: () => allNamed(hook.result, 'TopicTrendsSection')[0]?.props as unknown as TopicsProps,
    summary: () => allNamed(hook.result, 'WeakSpotsSummary')[0]?.props as { missedItemCount: number; judgedItemCount: number },
    scrollView: () => ({ ref: scroll.scrollRef as { current: unknown }, onScroll: scroll.onScroll as (event: unknown) => void }),
    refresh: (next: Partial<WeakSpots>) => {
      content = { ...content, ...next };
      hook.rerender();
    },
  };
}

beforeEach(() => {
  screen.fontScale = 1;
});
afterEach(() => cleanupHooks());

describe('Most missed pager bounds', () => {
  it('exactly five questions fit one page: no pager to turn', () => {
    const view = drawContent({ mostMissed: questionsOf(5) });
    expect(view.missed().paging).toMatchObject({ pageCount: 1, hasPrevious: false, hasNext: false });
    expect(view.shownKeys()).toHaveLength(5);
  });

  it('six questions: page 2 holds the one left, and Next stops there', () => {
    const view = drawContent({ mostMissed: questionsOf(6) });
    view.missed().onPageChange(1);
    expect(view.shownKeys()).toEqual(['k6']);
    expect(view.missed().paging).toMatchObject({ pageIndex: 1, pageCount: 2, rangeText: '6–6 of 6', hasNext: false, hasPrevious: true });
  });

  it('the top 10 is two full pages, "6–10 of 10" on the last', () => {
    expect(MOST_MISSED_LIMIT).toBe(10);
    const view = drawContent({ mostMissed: questionsOf(10) });
    view.missed().onPageChange(1);
    expect(view.missed().paging).toMatchObject({ pageCount: 2, rangeText: '6–10 of 10', hasNext: false });
    expect(view.shownKeys()).toEqual(['k6', 'k7', 'k8', 'k9', 'k10']);
  });

  it('a refresh that shrinks the list under page 2 shows the page that is left, and no pager', () => {
    const view = drawContent({ mostMissed: questionsOf(10) });
    view.missed().onPageChange(1);
    view.refresh({ mostMissed: questionsOf(3) });
    expect(view.shownKeys()).toEqual(['k1', 'k2', 'k3']);
    expect(view.missed().paging).toMatchObject({ pageIndex: 0, pageCount: 1, rangeText: '1–3 of 3' });
  });

  it('the fold drops out when a refresh leaves no most-missed question', () => {
    const view = drawContent({ mostMissed: questionsOf(6) });
    view.missed().onPageChange(1);
    view.refresh({ mostMissed: [] });
    expect(view.fold('missed')).toBeUndefined();
    expect(allNamed(view.hook.result, 'MostMissedSection')).toHaveLength(0);
  });

  it('while page 2 shows, the summary still gives the totals of the whole window', () => {
    const view = drawContent({ mostMissed: questionsOf(10, (index) => (index < 5 ? 'a' : 'b')) });
    view.missed().onPageChange(1);
    expect(view.missed().groups.map((group) => group.sourceAttemptId)).toEqual(['b']);
    expect(view.summary()).toMatchObject({ missedItemCount: 5, judgedItemCount: 10 });
  });

  it('an exam whose misses run over two pages shows on both, each time with the same miss count', () => {
    const view = drawContent({ mostMissed: questionsOf(8, (index) => (index === 1 ? 'b' : 'a')) });
    const firstPage = view.missed().groups;
    view.missed().onPageChange(1);
    const secondPage = view.missed().groups;
    expect(firstPage.map((group) => group.sourceAttemptId)).toEqual(['a', 'b']);
    expect(secondPage.map((group) => group.sourceAttemptId)).toEqual(['a']);
    expect(secondPage[0].questions.map((question) => question.key)).toEqual(['k6', 'k7', 'k8']);
    expect((secondPage[0] as unknown as { missedItemCount: number }).missedItemCount).toBe((firstPage[0] as unknown as { missedItemCount: number }).missedItemCount);
  });
});

describe('Topics pager bounds', () => {
  it('exactly three topics fit one page', () => {
    const view = drawContent({ topics: topicsOf(3), mostMissed: questionsOf(1) });
    expect(view.topics()).toMatchObject({ pageIndex: 0 });
  });

  it('a full window of 30 topics turns to its tenth page and no further', () => {
    const view = drawContent({ topics: topicsOf(30), mostMissed: questionsOf(1) });
    view.topics().onPageChange(9);
    expect(view.topics().pageIndex).toBe(9);
    // The section clamps on its own; a Next past the end is never offered (PagerRow greys it out).
    view.topics().onPageChange(-1);
    expect(view.topics().pageIndex).toBe(0);
  });
});

describe('opening a fold again starts it on page 1', () => {
  it('keeps the page while the fold closes (its body stays mounted, so its height must not jump), then starts on page 1 as it opens', () => {
    const view = drawContent({ topics: topicsOf(7), mostMissed: questionsOf(8) });
    view.fold('topics')?.onToggle('topics', true);
    view.topics().onPageChange(2);
    view.fold('topics')?.onToggle('topics', false);
    expect(view.topics().pageIndex).toBe(2);
    view.fold('topics')?.onToggle('topics', true);
    expect(view.topics().pageIndex).toBe(0);
  });

  it('reopening one fold leaves the page of another fold alone', () => {
    const view = drawContent({ topics: topicsOf(7), mostMissed: questionsOf(8) });
    view.fold('missed')?.onToggle('missed', true);
    view.missed().onPageChange(1);
    view.fold('topics')?.onToggle('topics', true);
    view.topics().onPageChange(1);
    view.fold('topics')?.onToggle('topics', false);
    view.fold('topics')?.onToggle('topics', true);
    expect(view.topics().pageIndex).toBe(0);
    expect(view.missed().paging.pageIndex).toBe(1);
  });
});

describe('a page turn keeps the fold header in view', () => {
  const scrolledTo = (offsetY: number) => {
    const view = drawContent({ mostMissed: questionsOf(8) });
    const scrollTo = vi.fn();
    view.scrollView().ref.current = { scrollTo };
    view.fold('missed')?.onLayoutTop('missed', 500);
    view.scrollView().onScroll({ nativeEvent: { contentOffset: { x: 0, y: offsetY } } });
    view.missed().onPageChange(1);
    return { view, scrollTo };
  };

  it('scrolls back to the Most missed header when the student had scrolled past it', () => {
    const { view, scrollTo } = scrolledTo(900);
    expect(scrollTo).toHaveBeenCalledWith({ y: 492, animated: false });
    expect(view.missed().paging.pageIndex).toBe(1);
  });

  it('leaves the scroll alone while the header is on screen', () => {
    const { scrollTo } = scrolledTo(200);
    expect(scrollTo).not.toHaveBeenCalled();
  });
});
