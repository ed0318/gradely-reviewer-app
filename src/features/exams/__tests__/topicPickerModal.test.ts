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
vi.mock('@/features/topics/hooks/useTopicsSearchList', () => ({ useTopicsSearchList: vi.fn() }));

const { cleanupHooks, renderHook } = await import('@/testing/hookHarness');
const { allNamed, textsIn } = await import('@/testing/elementTree');
const { useTopicsSearchList } = await import('@/features/topics/hooks/useTopicsSearchList');
const { TopicPickerModal } = await import('../components/TopicPickerModal');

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
const render = () => renderHook(() => TopicPickerModal({ visible: true, onChoose: vi.fn(), onClose: vi.fn() })).result;

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('TopicPickerModal', () => {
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
