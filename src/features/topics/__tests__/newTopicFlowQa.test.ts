import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * QA, templates import spec AC2: New topic on the Topics tab opens the title dialog at once (no chooser), and Create opens the new,
 * empty topic. Home's New topic card is covered by homeNextStepWiringQa; the empty topic's three buttons by emptyTopicLayoutQa.
 */
const stand = (name: string) => Object.assign(() => null, { displayName: name });
type CreateTopic = (input: { title: string; subject: string; directions: string }) => Promise<string>;
const hooks = vi.hoisted(() => ({ list: {} as Record<string, unknown>, createTopic: null as unknown as import('vitest').Mock<CreateTopic> }));

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@shopify/flash-list', () => ({ FlashList: stand('FlashList') }));
vi.mock('@/layout/tabletScale', () => ({ scaledControl: (size: number) => size }));
vi.mock('@/components/Screen', () => ({ Screen: stand('Screen') }));
vi.mock('@/components/ScreenHeader', () => ({ ScreenHeader: stand('ScreenHeader') }));
vi.mock('@/components/EmptyState', () => ({ EmptyState: stand('EmptyState') }));
vi.mock('@/components/EmptyStateWithAction', () => ({ EmptyStateWithAction: stand('EmptyStateWithAction') }));
vi.mock('@/components/PrimaryPill', () => ({ PrimaryPill: stand('PrimaryPill') }));
vi.mock('@/components/SearchSortControls', () => ({ SearchSortControls: stand('SearchSortControls') }));
vi.mock('@/features/tour/TourTarget', () => ({ TourTarget: stand('TourTarget') }));
vi.mock('@/features/tour/TourScrollContext', () => ({ TourScrollContext: { Provider: stand('TourScrollProvider') }, useListScroller: () => null }));
vi.mock('@/features/topics/components/TopicListFooter', () => ({ TopicListFooter: stand('TopicListFooter') }));
vi.mock('@/features/topics/components/TopicListSkeleton', () => ({ TopicListSkeleton: stand('TopicListSkeleton') }));
vi.mock('@/features/topics/components/TopicListRow', () => ({ TopicListRow: stand('TopicListRow') }));
vi.mock('@/features/topics/hooks/useTopicsSearchList', () => ({ useTopicsSearchList: () => hooks.list }));
vi.mock('@/features/topics/components/TopicDetailsDialog', () => ({ TopicDetailsDialog: stand('TopicDetailsDialog') }));
vi.mock('@/features/topics/actions', () => ({ createTopic: (input: Parameters<CreateTopic>[0]) => hooks.createTopic(input) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed } = await import('@/testing/elementTree');
const { router } = await import('@/testing/expoRouterStub');
const { NewTopicDialog } = await import('../components/NewTopicDialog');
const { default: TopicsScreen } = await import('../../../../app/(tabs)/topics');

const INPUT = { title: 'Algebra', subject: '', directions: '' };
const topicRow = { id: 't1', title: 'Old', subjectLabel: null, updatedAt: 1, questionCount: 3 };
const listOf = (overrides: Record<string, unknown>) => ({
  status: 'ready', hasNoTopics: false, hasNoMatches: false, hasMoreFailed: false, topics: [topicRow], sort: 'newest', searchText: '', searchTerm: '', countText: '1 topic',
  setSort: vi.fn(), setSearchText: vi.fn(), retry: vi.fn(), ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  hooks.createTopic = vi.fn<CreateTopic>();
  hooks.list = listOf({});
});
afterEach(() => cleanupHooks());

describe('New topic on the Topics tab (AC2)', () => {
  it.each([
    ['with topics, the header pill', listOf({})],
    ['with none, the pill in the empty state', listOf({ hasNoTopics: true, topics: [] })],
  ])('%s opens the title dialog straight away', (_name, list) => {
    hooks.list = list;
    const screen = renderHook(() => TopicsScreen());
    expect(allNamed(screen.result, 'NewTopicDialog')[0].props.visible).toBe(false);
    const pills = allNamed(screen.result, 'PrimaryPill').filter((pill) => pill.props.label === 'New topic');
    expect(pills).toHaveLength(1);
    (pills[0].props.onPress as () => void)();
    screen.rerender();
    expect(allNamed(screen.result, 'NewTopicDialog')[0].props.visible).toBe(true);
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe('the New topic dialog', () => {
  it('Create makes the topic, closes the dialog and opens the new topic', async () => {
    hooks.createTopic.mockResolvedValue('new-topic');
    const onClose = vi.fn();
    const dialog = renderHook(() => NewTopicDialog({ visible: true, onClose }));
    const form = allNamed(dialog.result, 'TopicDetailsDialog')[0];
    expect(form.props.mode).toBe('create');
    (form.props.onSubmit as (input: typeof INPUT) => void)(INPUT);
    await settle();
    expect(hooks.createTopic).toHaveBeenCalledWith(INPUT);
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/topic/[id]', params: { id: 'new-topic' } });
  });

  it('is busy while the topic is written, so Create is off until it lands', async () => {
    const write = deferred<string>();
    hooks.createTopic.mockReturnValue(write.promise);
    const dialog = renderHook(() => NewTopicDialog({ visible: true, onClose: vi.fn() }));
    (allNamed(dialog.result, 'TopicDetailsDialog')[0].props.onSubmit as (input: typeof INPUT) => void)(INPUT);
    expect(allNamed(dialog.result, 'TopicDetailsDialog')[0].props.isBusy).toBe(true);
    write.resolve('t2');
    await settle();
    expect(allNamed(dialog.result, 'TopicDetailsDialog')[0].props.isBusy).toBe(false);
  });

  it('keeps the dialog open with the error, and opens nothing, when the write fails', async () => {
    hooks.createTopic.mockRejectedValue(new Error('disk full'));
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const onClose = vi.fn();
    const dialog = renderHook(() => NewTopicDialog({ visible: true, onClose }));
    (allNamed(dialog.result, 'TopicDetailsDialog')[0].props.onSubmit as (input: typeof INPUT) => void)(INPUT);
    await settle();
    expect(allNamed(dialog.result, 'TopicDetailsDialog')[0].props.error).toBe("Couldn't save the topic on this phone. Try again.");
    expect(onClose).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
