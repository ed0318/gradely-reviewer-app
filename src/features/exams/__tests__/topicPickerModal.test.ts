import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicListItem } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/SearchField', () => import('@/testing/componentStubs'));
vi.mock('@shopify/flash-list', () => ({ FlashList: Object.assign(() => null, { displayName: 'FlashList' }) }));
vi.mock('../components/TopicChoiceRow', () => ({ TopicChoiceRow: Object.assign(() => null, { displayName: 'TopicChoiceRow' }) }));
vi.mock('react-native-safe-area-context', () => ({ SafeAreaProvider: Object.assign(() => null, { displayName: 'SafeAreaProvider' }) }));
vi.mock('@/layout/useLayout', () => ({ useSystemInsets: () => ({ top: 30, bottom: 48 }) }));
vi.mock('@/features/topics/hooks/useTopicsSearchList', () => ({ useTopicsSearchList: vi.fn() }));

const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { useTopicsSearchList } = await import('@/features/topics/hooks/useTopicsSearchList');
const { TopicPickerModal } = await import('../components/TopicPickerModal');
const { TopicPickerContent } = await import('../components/TopicPickerContent');

/** A style prop (an object or an array of them) as one object. */
const collectStyle = (style: unknown): Record<string, unknown> => Object.assign({}, ...[style].flat(Infinity).filter(Boolean));

const topic = (id: string, title: string): TopicListItem => ({ id, title, subjectLabel: null, updatedAt: 1, questionCount: 4 });
type Search = ReturnType<typeof useTopicsSearchList>;
const provide = (extra: Partial<Search>) =>
  vi.mocked(useTopicsSearchList).mockReturnValue({
    status: 'ready',
    retry: vi.fn(),
    hasMoreFailed: false,
    topics: [topic('a', 'Algebra')],
    searchText: '',
    searchTerm: '',
    sort: 'newest',
    setSearchText: vi.fn(),
    setSort: vi.fn(),
    hasNoTopics: false,
    hasNoMatches: false,
    countText: '1 topic',
    ...extra,
  });
const renderModal = () => renderHook(() => TopicPickerModal({ visible: true, onChoose: vi.fn(), onClose: vi.fn() })).result;
/** What the modal shows: the modal's own content component, called with the props the modal gave it. */
const render = () => {
  const [content] = allNamed(renderModal(), 'TopicPickerContent');
  return renderHook(() => callComponent(TopicPickerContent, content.props)).result;
};

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('TopicPickerModal', () => {
  it('draws under the system bars, in a safe-area window of its own, so the content pads for them itself (U-3)', () => {
    provide({});
    const tree = renderModal();
    expect(allNamed(tree, 'Modal')[0].props).toMatchObject({ statusBarTranslucent: true, navigationBarTranslucent: true });
    expect(allNamed(tree, 'SafeAreaProvider')).toHaveLength(1);
  });

  it('keeps the title below the status bar and the last topic above the navigation bar on Android', () => {
    provide({});
    const tree = render();
    const header = collectStyle(allNamed(tree, 'View')[1].props.style);
    expect(header.paddingTop).toBe(30 + 14);
    const list = collectStyle(allNamed(tree, 'FlashList')[0].props.contentContainerStyle);
    expect(list.paddingBottom).toBe(48 + 8);
  });

  it('has a search field over the topics, wired to the shared topic search', () => {
    const setSearchText = vi.fn();
    provide({ searchText: 'alg', setSearchText });
    const tree = render();
    const [field] = allNamed(tree, 'SearchField');
    expect(field.props).toMatchObject({ value: 'alg', placeholder: 'Search topics' });
    (field.props.onChangeText as (text: string) => void)('algeb');
    expect(setSearchText).toHaveBeenCalledWith('algeb');
    expect(allNamed(tree, 'FlashList')).toHaveLength(1);
  });

  it('says nothing matches, keeping the field so the search can be changed', () => {
    provide({ topics: [], searchText: 'zzz', searchTerm: 'zzz', hasNoMatches: true });
    const tree = render();
    expect(textsIn(tree)).toContain('Nothing matches “zzz”.');
    expect(allNamed(tree, 'SearchField')).toHaveLength(1);
    expect(allNamed(tree, 'FlashList')).toHaveLength(0);
  });

  it('shows no search field when there are no topics, or the read failed', () => {
    provide({ topics: [], hasNoTopics: true });
    expect(allNamed(render(), 'SearchField')).toHaveLength(0);
    provide({ status: 'error', topics: [] });
    const tree = render();
    expect(allNamed(tree, 'SearchField')).toHaveLength(0);
    expect(allNamed(tree, 'EmptyState')[0].props.title).toBe("Couldn't read your topics");
  });
});
