import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
const menu = vi.hoisted(() => ({ close: vi.fn(), open: vi.fn() }));
vi.mock('@/components/AnchoredMenu', () => ({
  AnchoredMenu: Object.assign(() => null, { displayName: 'AnchoredMenu' }),
  useMenuAnchor: () => ({ ref: { current: null }, anchor: null, open: menu.open, close: menu.close }),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { FilterMenuButton } = await import('../FilterMenuButton');

type Node = { props: Record<string, unknown> };
const press = (element: Node | undefined) => (element?.props.onPress as () => void)();
type Option = { value: string; label: string; count?: number; accessibilityLabel?: string; isDisabled?: boolean };
const OPTIONS: Option[] = [
  { value: 'all', label: 'All', count: 40, accessibilityLabel: 'All, 40 questions' },
  { value: 'multiple', label: 'Multiple choice', count: 24, accessibilityLabel: 'Multiple choice, 24 questions' },
  { value: 'essay', label: 'Essay', count: 3, accessibilityLabel: 'Essay, 3 questions' },
  { value: 'identification', label: 'Identification', count: 0, accessibilityLabel: 'Identification, none', isDisabled: true },
  { value: 'truefalse', label: 'True or false', count: 1, accessibilityLabel: 'True or false, 1 question' },
];
const baseProps: { value: string; options: Option[]; menuTitle: string; buttonLabel: string; buttonHint: string; onChange: (value: string) => void } = { value: 'all', options: OPTIONS, menuTitle: 'QUESTION TYPE', buttonLabel: 'Question type: All', buttonHint: 'Opens the question types', onChange: vi.fn() };
const draw = (overrides: Partial<typeof baseProps> & { isActive?: boolean; isDisabled?: boolean } = {}) => renderHook(() => callComponent(FilterMenuButton, { ...baseProps, ...overrides })).result;
const items = (tree: unknown) => allNamed(tree, 'Pressable').filter((element) => element.props.accessibilityRole === 'menuitem');
const buttonOf = (tree: unknown) => allNamed(tree, 'Pressable')[0];

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('FilterMenuButton', () => {
  it('is a button with a label and a hint that opens the menu, titled and wide enough for the counts', () => {
    const tree = draw();
    expect(buttonOf(tree).props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Question type: All', accessibilityHint: 'Opens the question types', accessibilityState: { disabled: false } });
    press(buttonOf(tree));
    expect(menu.open).toHaveBeenCalled();
    expect(allNamed(tree, 'AnchoredMenu')[0].props).toMatchObject({ title: 'QUESTION TYPE', width: 260 });
  });

  it('shows each label with its count, and reads the label the option carries', () => {
    const tree = draw();
    expect(textsIn(tree)).toEqual(['All', '40', 'Multiple choice', '24', 'Essay', '3', 'Identification', '0', 'True or false', '1']);
    expect(items(tree).map((item) => item.props.accessibilityLabel)).toEqual(['All, 40 questions', 'Multiple choice, 24 questions', 'Essay, 3 questions', 'Identification, none', 'True or false, 1 question']);
  });

  it('marks the chosen row selected', () => {
    const states = items(draw({ value: 'essay' })).map((item) => (item.props.accessibilityState as { selected: boolean }).selected);
    expect(states).toEqual([false, false, true, false, false]);
  });

  it('a row with a count but no spoken label of its own is read by its plain label', () => {
    const tree = draw({ options: [{ value: 'a', label: 'Alpha', count: 2 }] });
    expect(items(tree)[0].props.accessibilityLabel).toBeUndefined();
  });

  it('a row with no count has no count text and keeps its plain label (the sort menus)', () => {
    const tree = draw({ options: [{ value: 'newest', label: 'Newest first' }, { value: 'oldest', label: 'Oldest first' }] });
    expect(textsIn(tree)).toEqual(['Newest first', 'Oldest first']);
    expect(items(tree)[0].props.accessibilityLabel).toBeUndefined();
    expect(allNamed(tree, 'AnchoredMenu')[0].props.width).toBe(240);
  });

  it('choosing another row closes the menu and reports it; choosing the chosen row only closes it', () => {
    const onChange = vi.fn();
    const tree = draw({ onChange });
    const [all, multiple] = items(tree);
    press(all);
    expect(menu.close).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
    press(multiple);
    expect(menu.close).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenCalledWith('multiple');
  });

  it('a disabled row does nothing and the menu stays open; it reads as disabled', () => {
    const onChange = vi.fn();
    const tree = draw({ onChange });
    const none = items(tree)[3];
    expect(none.props.accessibilityState).toMatchObject({ disabled: true });
    press(none);
    expect(onChange).not.toHaveBeenCalled();
    expect(menu.close).not.toHaveBeenCalled();
  });

  it('the chosen row is never disabled', () => {
    const onChange = vi.fn();
    const tree = draw({ value: 'identification', onChange });
    const chosen = items(tree)[3];
    expect(chosen.props.accessibilityState).toEqual({ selected: true });
    press(chosen);
    expect(menu.close).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('active: a primary border and tint; at rest the border is reserved but transparent', () => {
    const style = (isActive: boolean) => {
      const styleOf = buttonOf(draw({ isActive })).props.style as (state: { pressed: boolean }) => Array<Record<string, unknown> | false>;
      return Object.assign({}, ...styleOf({ pressed: false }).filter(Boolean));
    };
    expect(style(false)).toMatchObject({ borderWidth: 1.5, borderColor: 'transparent' });
    expect(style(true)).toMatchObject({ borderWidth: 1.5, borderColor: 'x', backgroundColor: 'x' });
  });

  it('disabled: the button says so and cannot be pressed', () => {
    const tree = draw({ isDisabled: true });
    expect(buttonOf(tree).props).toMatchObject({ disabled: true, accessibilityState: { disabled: true } });
  });
});
