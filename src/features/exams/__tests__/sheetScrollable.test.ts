import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * QA: a Sheet whose content is one gorhom scrollable (`isScrollable`) is not wrapped in a BottomSheetView, which
 * broke the sheet's height and its scrolling; every other sheet still is. The question list is the one that scrolls,
 * and it keeps its title in view (a sticky first child) while the grid moves.
 */

vi.mock('react', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react')>()),
  ...(await import('@/testing/hookHarness')).harnessHooks,
  useEffectEvent: <F>(callback: F) => callback,
  useImperativeHandle: () => undefined,
}));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), BackHandler: { addEventListener: vi.fn(() => ({ remove: vi.fn() })) } }));
vi.mock('react-native-safe-area-context', () => ({ useSafeAreaInsets: () => ({ top: 0, bottom: 34, left: 0, right: 0 }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/layout/useLayout', () => ({ SHEET_MAX: 600, useLayout: () => ({ sheetInset: () => 0, height: 800 }) }));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('../components/QuestionMapCell', () => ({ QuestionMapCell: Object.assign(() => null, { displayName: 'QuestionMapCell' }) }));
vi.mock('../components/QuestionMapLegend', () => ({ QuestionMapLegend: Object.assign(() => null, { displayName: 'QuestionMapLegend' }) }));
vi.mock('@gorhom/bottom-sheet', () => {
  const stand = (name: string) => Object.assign(() => null, { displayName: name });
  return { default: stand('BottomSheet'), BottomSheetBackdrop: stand('BottomSheetBackdrop'), BottomSheetView: stand('BottomSheetView'), BottomSheetScrollView: stand('BottomSheetScrollView') };
});

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, textsIn } = await import('@/testing/elementTree');
const { createElement } = await import('react');
const { Sheet } = await import('@/components/Sheet');
const { QuestionMapSheet } = await import('../components/QuestionMapSheet');

afterEach(() => cleanupHooks());

// `render` is the forwardRef function itself, so a test can read the tree it returns without a renderer.
const renderSheet = (props: Record<string, unknown>) => renderHook(() => (Sheet as unknown as { render: (props: unknown, ref: null) => unknown }).render(props, null)).result;

describe('Sheet isScrollable', () => {
  it('hands a scrollable over as the sheet\'s only child, with no BottomSheetView around it', () => {
    const scrollable = createElement('BottomSheetScrollView');
    const tree = renderSheet({ isScrollable: true, children: scrollable });
    expect(allNamed(tree, 'BottomSheetView')).toHaveLength(0);
    expect(allNamed(tree, 'BottomSheet')[0].props.children).toBe(scrollable);
  });

  it('wraps every other sheet\'s content in a BottomSheetView, padded for the bottom inset', () => {
    const tree = renderSheet({ children: createElement('Text') });
    const wrapper = allNamed(tree, 'BottomSheetView');
    expect(wrapper).toHaveLength(1);
    expect(wrapper[0].props.style).toEqual({ paddingBottom: 34 });
  });
});

describe('QuestionMapSheet', () => {
  const props = { visible: false, flaggedOnly: false, questions: [{ id: 'q1' }, { id: 'q2' }], given: {}, currentIndex: 0, onClose: vi.fn(), onPick: vi.fn() };
  const render = (overrides: Partial<typeof props> = {}) => renderHook(() => QuestionMapSheet({ ...props, ...overrides })).result;

  it('passes isScrollable, and its one child is the scroll view', () => {
    const tree = render();
    const sheet = allNamed(tree, 'Sheet')[0];
    expect(sheet.props.isScrollable).toBe(true);
    expect(allNamed(tree, 'BottomSheetScrollView')).toHaveLength(1);
  });

  it('keeps the title as the first child, stuck to the top while the grid scrolls', () => {
    const tree = render({ flaggedOnly: true });
    const scroll = allNamed(tree, 'BottomSheetScrollView')[0];
    expect(scroll.props.stickyHeaderIndices).toEqual([0]);
    const [header] = scroll.props.children as Array<{ props: Record<string, unknown> }>;
    expect(header.props.style).toMatchObject({ backgroundColor: 'x' });
    expect(textsIn(header)).toEqual(['Flagged questions']);
    // No Close button: the screen reader's escape gesture closes it instead.
    expect(allNamed(header, 'Pressable')).toHaveLength(0);
    expect(scroll.props.onAccessibilityEscape).toBe(props.onClose);
  });
});
