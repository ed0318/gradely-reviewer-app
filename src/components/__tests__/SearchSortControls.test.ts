import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/SearchField', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/AnchoredMenu', () => ({
  AnchoredMenu: Object.assign(() => null, { displayName: 'AnchoredMenu' }),
  useMenuAnchor: () => ({ ref: { current: null }, anchor: null, open: vi.fn(), close: vi.fn() }),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { SearchSortControls } = await import('../SearchSortControls');
const { FilterMenuButton } = await import('../FilterMenuButton');

type Node = { props: Record<string, unknown> };
const press = (element: Node | undefined) => (element?.props.onPress as () => void)();
const props = { sort: 'newest' as const, searchText: 'alg', searchPlaceholder: 'Search topics', countText: '3 of 36 topics', sortMenuTitle: 'SORT BY LAST EDIT', onChangeSearch: vi.fn() };
// The bar hands the button its choices; the button is drawn here too, so the whole control is read as the person sees it.
const drawBar = (sort: 'newest' | 'oldest', onChangeSort: () => void) => {
  const bar = callComponent(SearchSortControls, { ...props, sort, onChangeSort });
  return [callComponent(FilterMenuButton, allNamed(bar, 'FilterMenuButton')[0].props), bar];
};
const draw = (sort: 'newest' | 'oldest', onChangeSort = vi.fn()) => ({ onChangeSort, tree: renderHook(() => drawBar(sort, onChangeSort)).result });
const menuItems = (tree: unknown) => allNamed(tree, 'Pressable').filter((element) => element.props.accessibilityRole === 'menuitem');

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('SearchSortControls', () => {
  it('puts the search beside the filter button, with the count and the order under them', () => {
    const { tree } = draw('oldest');
    const search = allNamed(tree, 'SearchField')[0];
    expect(search.props).toMatchObject({ value: 'alg', placeholder: 'Search topics' });
    expect(textsIn(tree).at(-1)).toBe('3 of 36 topics · oldest first');
  });

  it('types into the search through onChangeSearch', () => {
    const { tree } = draw('newest');
    (allNamed(tree, 'SearchField')[0].props.onChangeText as (text: string) => void)('alge');
    expect(props.onChangeSearch).toHaveBeenCalledWith('alge');
  });

  it('names the current order for a screen reader and lists Newest and Oldest in the menu, the current one selected', () => {
    const { tree } = draw('newest');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Sort: Newest first');
    expect(allNamed(tree, 'AnchoredMenu')[0].props.title).toBe('SORT BY LAST EDIT');
    expect(textsIn(tree).slice(0, 2)).toEqual(['Newest first', 'Oldest first']);
    expect(menuItems(tree).map((item) => (item.props.accessibilityState as { selected: boolean }).selected)).toEqual([true, false]);
  });

  it('changes the order only when the other one is picked', () => {
    const { tree, onChangeSort } = draw('newest');
    const [newest, oldest] = menuItems(tree);
    press(newest);
    expect(onChangeSort).not.toHaveBeenCalled();
    press(oldest);
    expect(onChangeSort).toHaveBeenCalledWith('oldest');
  });

  it('keeps the count line, and gives it no spoken label, until a screen asks for one', () => {
    const { tree } = draw('newest');
    const count = allNamed(tree, 'Text').at(-1);
    expect(count?.props.accessibilityLabel).toBeUndefined();
    expect(count?.props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('SearchSortControls with its own sort options and a slot under the search', () => {
  const OPTIONS = [
    { value: 'newestMade', label: 'Newest made' },
    { value: 'oldestMade', label: 'Oldest made' },
    { value: 'lastTaken', label: 'Last taken' },
  ] as const;
  const drawCustom = (sort: 'newestMade' | 'oldestMade' | 'lastTaken', extra: Record<string, unknown> = {}) => {
    const onChangeSort = vi.fn();
    const bar = () => {
      const control = callComponent(SearchSortControls, { ...props, countText: '14 exams', sortMenuTitle: 'SORT BY', sort, sortOptions: OPTIONS, onChangeSort, ...extra });
      return [callComponent(FilterMenuButton, allNamed(control, 'FilterMenuButton')[0].props), control];
    };
    return { onChangeSort, tree: renderHook(bar).result };
  };

  it('lists all three choices, names the current one, and reports a pick', () => {
    const { tree, onChangeSort } = drawCustom('newestMade');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Sort: Newest made');
    expect(allNamed(tree, 'AnchoredMenu')[0].props.title).toBe('SORT BY');
    expect(textsIn(tree).slice(0, 3)).toEqual(['Newest made', 'Oldest made', 'Last taken']);
    press(menuItems(tree)[2]);
    expect(onChangeSort).toHaveBeenCalledWith('lastTaken');
  });

  it('puts the order, in lower case, after the count', () => {
    expect(textsIn(drawCustom('lastTaken').tree).at(-1)).toBe('14 exams · last taken');
  });

  it('draws the slot between the search and the count line, in a row', () => {
    const marker = { type: 'Segment', props: {}, key: null };
    const { tree } = drawCustom('newestMade', { belowSearch: marker });
    const views = allNamed(tree, 'View');
    expect(views.some((view) => (view.props.style as { flexDirection?: string } | undefined)?.flexDirection === 'row' && view.props.children === marker)).toBe(true);
  });

  it('draws no extra row when there is no slot', () => {
    const withSlot = allNamed(drawCustom('newestMade', { belowSearch: { type: 'Segment', props: {}, key: null } }).tree, 'View').length;
    expect(allNamed(drawCustom('newestMade').tree, 'View')).toHaveLength(withSlot - 1);
  });

  it('speaks the count with its order, and goes quiet while rows are still arriving', () => {
    const settled = allNamed(drawCustom('oldestMade', { countSpokenText: '3 of 14 exams' }).tree, 'Text').at(-1);
    expect(settled?.props.accessibilityLabel).toBe('3 of 14 exams, sorted by oldest made');
    expect(settled?.props.accessibilityLiveRegion).toBe('polite');
    const filling = allNamed(drawCustom('oldestMade', { countSpokenText: '50 or more exams', isCountAnnounced: false }).tree, 'Text').at(-1);
    expect(filling?.props.accessibilityLiveRegion).toBe('none');
  });
});
