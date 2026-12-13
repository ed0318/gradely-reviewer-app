import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AttemptStatus } from '@/db/records';
import type { ExamListItem } from '@/db/repositories/exams';
import { manilaEpoch } from '@/lib/manilaDay';

/**
 * QA for the Exams tab's view (AC2, AC5, AC6): what the FlashList is handed after a filter change (the regression
 * where it held the old first row), what shows when no row does, the footer, and that a row pushes the detail.
 * Components are called as functions; children are named stand-ins whose props are read back.
 */

const screen = vi.hoisted(() => ({ fontScale: 1 }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), useWindowDimensions: () => ({ width: 360, height: 780, fontScale: screen.fontScale, scale: 3 }) }));
vi.mock('expo-router', async () => ({ ...(await import('@/testing/expoRouterStub')), useScrollToTop: vi.fn() }));
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/layout/useLayout', () => ({ LARGE_TEXT: 1.3 }));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/components/SearchSortControls', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, nameOf, textsIn, textOf, collectElements } = await import('@/testing/elementTree');
const { router, useScrollToTop } = (await import('expo-router')) as unknown as { router: { push: ReturnType<typeof vi.fn> }; useScrollToTop: ReturnType<typeof vi.fn> };
const { ExamsListBody } = await import('../components/ExamsListBody');
const { ExamListEmpty } = await import('../components/ExamListEmpty');
const { ExamListFooter } = await import('../components/ExamListFooter');
const { ExamListRow } = await import('../components/ExamListRow');
const { arrangeExams } = await import('../examListView');

type Props = Record<string, unknown>;
type List = Parameters<typeof ExamsListBody>[0]['list'];

const exam = (id: string, name: string, createdAt: number, latestStatus: AttemptStatus | null): ExamListItem => ({
  id,
  topicId: null,
  name,
  itemCount: 30,
  shuffleQuestions: false,
  shuffleChoices: false,
  createdAt,
  attemptCount: latestStatus === null ? 0 : 3,
  latestStatus,
  latestScore: latestStatus === 'finished' ? 24 : null,
  latestTotalPoints: latestStatus === 'finished' ? 30 : null,
});
const ALL = [
  exam('a', 'Numerical drill #5', manilaEpoch(2026, 12, 8), 'finished'),
  exam('b', 'LET Gen Ed - Reading', manilaEpoch(2026, 12, 6), 'in_progress'),
  exam('c', 'Señorita vocabulary', manilaEpoch(2026, 12, 4), 'scheduled'),
  exam('d', 'Civil Service mock', manilaEpoch(2026, 12, 2), 'charging'),
];

const listOf = (overrides: Partial<List> = {}): List =>
  ({
    status: 'ready',
    retry: vi.fn(),
    exams: ALL,
    searchText: '',
    searchTerm: '',
    sort: 'newestMade',
    statusFilter: 'all',
    setSearchText: vi.fn(),
    setSort: vi.fn(),
    setStatusFilter: vi.fn(),
    lastTakenById: null,
    hasNoExams: false,
    isFilling: false,
    isLoadingMore: false,
    hasFillFailed: false,
    retryFill: vi.fn(),
    loadMoreOnScroll: vi.fn(),
    countText: '4 exams',
    countSpokenText: '4 exams',
    isCountAnnounced: true,
    ...overrides,
  }) as List;

const flashListOf = (tree: unknown) => allNamed(tree, 'FlashList')[0].props as Props;
const elementProps = (node: unknown) => (node as { props: Props }).props;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  screen.fontScale = 1;
});

describe('ExamsListBody: the list after a filter change (FlashList first-row regression)', () => {
  it('turns off maintainVisibleContentPosition, so a narrowed list starts at its own first row', () => {
    const tree = renderHook(() => callComponent(ExamsListBody, { list: listOf() })).result;
    expect(flashListOf(tree).maintainVisibleContentPosition).toEqual({ disabled: true });
  });

  it('hands FlashList the new rows, new first row first, on the render after the segment changes, and keeps the anchor off', () => {
    let list = listOf();
    const hook = renderHook(() => callComponent(ExamsListBody, { list }));
    expect((flashListOf(hook.result).data as ExamListItem[])[0].id).toBe('a');
    const narrowed = arrangeExams(ALL, { searchTerm: '', status: 'notStarted', sort: 'newestMade', lastTakenById: null });
    list = listOf({ exams: narrowed, statusFilter: 'notStarted', countText: '2 of 4 exams' });
    hook.rerender();
    const props = flashListOf(hook.result);
    expect((props.data as ExamListItem[]).map((item) => item.id)).toEqual(['c', 'd']);
    expect(props.maintainVisibleContentPosition).toEqual({ disabled: true });
    const keyOf = props.keyExtractor as (item: ExamListItem) => string;
    expect((props.data as ExamListItem[]).map(keyOf)).toEqual(['c', 'd']);
  });

  it('re-sorting changes the order handed to FlashList, with stable keys per exam', () => {
    let list = listOf();
    const hook = renderHook(() => callComponent(ExamsListBody, { list }));
    list = listOf({ exams: [...ALL].reverse(), sort: 'oldestMade' });
    hook.rerender();
    const props = flashListOf(hook.result);
    expect((props.data as ExamListItem[]).map(props.keyExtractor as (item: ExamListItem) => string)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('scrolls to the top on a second tap of the Exams tab, pages on end reached, and keeps taps while the keyboard is up', () => {
    const list = listOf();
    const tree = renderHook(() => callComponent(ExamsListBody, { list })).result;
    expect(useScrollToTop).toHaveBeenCalledTimes(1);
    const props = flashListOf(tree);
    expect(props.onEndReached).toBe(list.loadMoreOnScroll);
    expect(props.keyboardShouldPersistTaps).toBe('handled');
  });

  it('wires the count line, the three sorts and the status segments into the search bar', () => {
    const tree = renderHook(() => callComponent(ExamsListBody, { list: listOf({ countText: '3 of 14 exams', countSpokenText: '3 of 14 exams', isCountAnnounced: false }) })).result;
    const controls = allNamed(tree, 'SearchSortControls')[0].props as Props;
    expect(controls).toMatchObject({ countText: '3 of 14 exams', isCountAnnounced: false, searchPlaceholder: 'Search exams', sortMenuTitle: 'SORT BY' });
    expect((controls.sortOptions as Array<{ label: string }>).map((option) => option.label)).toEqual(['Newest made', 'Oldest made', 'Last taken']);
    expect(nameOf(controls.belowSearch as never)).toBe('ExamStatusSegments');
  });

  it('a row opens the exam detail by push (Back returns to Exams)', () => {
    const tree = renderHook(() => callComponent(ExamsListBody, { list: listOf() })).result;
    const renderItem = flashListOf(tree).renderItem as (info: { item: ExamListItem }) => unknown;
    const row = allNamed(renderItem({ item: ALL[1] }), 'ExamListRow')[0].props as Props;
    (row.onOpen as (id: string) => void)(ALL[1].id);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exams/[id]', params: { id: 'b' } });
  });

  it('passes the taken date to a row only under Last taken', () => {
    const taken = new Map([['a', 123]]);
    const tree = renderHook(() => callComponent(ExamsListBody, { list: listOf({ sort: 'lastTaken', lastTakenById: taken }) })).result;
    const renderItem = flashListOf(tree).renderItem as (info: { item: ExamListItem }) => unknown;
    expect((allNamed(renderItem({ item: ALL[0] }), 'ExamListRow')[0].props as Props).takenAt).toBe(123);
    expect((allNamed(renderItem({ item: ALL[1] }), 'ExamListRow')[0].props as Props).takenAt).toBeNull();
    expect(flashListOf(tree).extraData).toBe(taken);
  });

  it('draws no footer under an empty list (the empty block says it all), and the fill footer under rows', () => {
    const empty = renderHook(() => callComponent(ExamsListBody, { list: listOf({ exams: [], isFilling: true }) })).result;
    expect(flashListOf(empty).ListFooterComponent).toBeNull();
    const filling = renderHook(() => callComponent(ExamsListBody, { list: listOf({ isFilling: true }) })).result;
    expect(elementProps(flashListOf(filling).ListFooterComponent)).toMatchObject({ isFilling: true });
  });

  it('says "Loading more exams" under the rows for a scroll page too, not only for a fill', () => {
    const scrolling = renderHook(() => callComponent(ExamsListBody, { list: listOf({ isLoadingMore: true }) })).result;
    expect(elementProps(flashListOf(scrolling).ListFooterComponent)).toMatchObject({ isFilling: true });
    const idle = renderHook(() => callComponent(ExamsListBody, { list: listOf() })).result;
    expect(elementProps(flashListOf(idle).ListFooterComponent)).toMatchObject({ isFilling: false });
  });

  it('"Show all exams" in an empty segment sets All and leaves the search alone', () => {
    const list = listOf({ exams: [], statusFilter: 'finished', searchText: 'drill', searchTerm: 'drill' });
    const tree = renderHook(() => callComponent(ExamsListBody, { list })).result;
    const empty = elementProps(flashListOf(tree).ListEmptyComponent);
    (empty.onShowAll as () => void)();
    expect(list.setStatusFilter).toHaveBeenCalledWith('all');
    expect(list.setSearchText).not.toHaveBeenCalled();
  });
});

describe('ExamListEmpty: never "no matches" while rows may still come (AC3, AC5)', () => {
  const base = { statusFilter: 'all' as const, searchTerm: 'drill', isFilling: false, hasFillFailed: false, onRetryFill: vi.fn(), onShowAll: vi.fn() };

  it('shows the spinner, not "Nothing matches", while filling', () => {
    const tree = callComponent(ExamListEmpty, { ...base, isFilling: true });
    expect(nameOf(tree as never)).toBe('ExamListFooter');
    const footer = callComponent(ExamListFooter, { isFilling: true, hasFillFailed: false, onRetry: vi.fn() });
    expect(nameOf(footer as never)).toBe('ExamListSpinner');
    expect(elementProps(footer).text).toBe('Loading more exams');
    expect(textsIn(tree)).not.toContain('Nothing matches “drill”.');
  });

  it('shows the fill error with Try again, not "Nothing matches", when the rest could not be read', () => {
    const onRetryFill = vi.fn();
    const tree = callComponent(ExamListEmpty, { ...base, hasFillFailed: true, onRetryFill });
    expect(elementProps(tree)).toMatchObject({ hasFillFailed: true, onRetry: onRetryFill });
    const footer = callComponent(ExamListFooter, { isFilling: false, hasFillFailed: true, onRetry: onRetryFill });
    expect(textsIn(footer)).toEqual(['Could not read the rest of your exams']);
    const [button] = allNamed(footer, 'Button');
    expect(button.props.label).toBe('Try again');
    (button.props.onPress as () => void)();
    expect(onRetryFill).toHaveBeenCalledTimes(1);
  });

  it('says what the search found nothing for once everything is read, with the curly quotes Topics uses', () => {
    expect(textsIn(callComponent(ExamListEmpty, { ...base, searchTerm: 'Señor 📚' }))).toEqual(['Nothing matches “Señor 📚”.']);
  });

  it.each([
    ['notStarted', 'No exams to start'],
    ['inProgress', 'No exams in progress'],
    ['finished', 'No finished exams'],
  ] as const)('an empty %s segment says "%s" and offers "Show all exams"', (statusFilter, title) => {
    const onShowAll = vi.fn();
    const tree = callComponent(ExamListEmpty, { ...base, searchTerm: '', statusFilter, onShowAll });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title, subtitle: 'Try another filter, or show every exam.' });
    const [button] = allNamed(tree, 'Button');
    expect(button.props).toMatchObject({ label: 'Show all exams', variant: 'outline' });
    (button.props.onPress as () => void)();
    expect(onShowAll).toHaveBeenCalledTimes(1);
  });

  it('names the segment when a search is typed in it', () => {
    const tree = callComponent(ExamListEmpty, { ...base, statusFilter: 'finished' });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title: 'No matches in Finished', subtitle: 'Nothing in this filter matches “drill”. Show all exams to search every one.' });
  });
});

describe('ExamListRow: word, label and tap per latest-attempt state (AC4)', () => {
  const rowOf = (item: ExamListItem, takenAt: number | null = null) => {
    const onOpen = vi.fn();
    const tree = renderHook(() => callComponent(ExamListRow, { exam: item, takenAt, onOpen })).result;
    return { tree, onOpen, pressable: allNamed(tree, 'Pressable')[0] };
  };

  it.each([
    ['finished', 'Finished', '3 attempts · last 24/30'],
    ['in_progress', 'In progress', 'Attempt 3 started'],
    ['ready', 'Not started', 'Not taken yet'],
    [null, 'Not started', 'Not taken yet'],
    ['scheduled', 'Scheduled', 'Open to see the start time'],
    ['charging', 'Waiting', 'Waiting for internet'],
  ] as const)('latest %s shows "%s" and "%s", in words and in the spoken label', (status, word, line) => {
    const { tree, pressable } = rowOf(exam('x', 'Drill', manilaEpoch(2026, 12, 8), status));
    expect(textsIn(tree)).toEqual(['Drill', '30 items · Made Dec 8, 2026', line, word]);
    expect(pressable.props).toMatchObject({
      accessibilityRole: 'button',
      accessibilityLabel: `Drill, ${word}, 30 items, made Dec 8, 2026. ${line}`,
      accessibilityHint: 'Opens the exam',
    });
  });

  it('one tap target: the whole row opens its exam', () => {
    const { tree, onOpen, pressable } = rowOf(ALL[0]);
    expect(allNamed(tree, 'Pressable')).toHaveLength(1);
    (pressable.props.onPress as () => void)();
    expect(onOpen).toHaveBeenCalledWith('a');
  });

  it('at large text the status word moves under the lines and the name shows in full', () => {
    screen.fontScale = 1.6;
    const { tree, pressable } = rowOf(ALL[1]);
    const inner = collectElements(pressable.props.children).filter((element) => nameOf(element) === 'View')[0];
    expect(allNamed(inner, 'Text').map((element) => textOf(element))).toContain('In progress');
    expect(allNamed(tree, 'Text')[0].props.numberOfLines).toBeUndefined();
    expect(allNamed(tree, 'Text')[1].props.numberOfLines).toBe(3);
  });

  it('under Last taken a taken exam says "Taken" in words and label', () => {
    const { tree, pressable } = rowOf(ALL[0], manilaEpoch(2026, 12, 9));
    expect(textsIn(tree)[1]).toBe('30 items · Taken Dec 9, 2026');
    expect(String(pressable.props.accessibilityLabel)).toContain('taken Dec 9, 2026');
  });
});
