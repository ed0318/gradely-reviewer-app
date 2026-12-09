import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ComboOption } from '@/components/ComboBox';
import { ALL_TOPICS } from '../weakSpotsTopicFilter';

/**
 * QA for the TOPIC field as the student meets it (spec reviewer-weak-spots-topic-filter.md, "Dropdown search v2",
 * AC1, AC11, AC12, AC13): the real `WeakSpotsScopeRow` driving the real shared `ComboBox` (unchanged), with only
 * react-native's views and the icon stubbed. What is checked is what the field says and does with this
 * feature's options and search, not the ComboBox itself.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', async () => ({ ...(await import('@/testing/reactNativeStub')), useWindowDimensions: () => ({ width: 390, height: 844, scale: 3, fontScale: 1 }) }));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { allNamed, collectElements, textsIn } = await import('@/testing/elementTree');
const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { ComboBox } = await import('@/components/ComboBox');
const { WeakSpotsScopeRow } = await import('../components/WeakSpotsScopeRow');
const { buildTopicComboOptions } = await import('../weakSpotsTopicSearch');

const OPTIONS: ComboOption[] = buildTopicComboOptions({
  allCount: 1300,
  topics: [
    { topicId: 't-sen', title: 'Señorita vocab 📚', attemptCount: 1 },
    { topicId: 't-geo', title: 'Geometry', attemptCount: 1250 },
    { topicId: 't-alg', title: 'Algebra', attemptCount: 42 },
  ],
});

type RowProps = Parameters<typeof WeakSpotsScopeRow>[0];
type Element = { type: unknown; props: Record<string, unknown> };

/** The scope row, then the ComboBox it hands its props to, rendered in one hook instance as React would. */
function mountField(initial: Partial<RowProps> = {}) {
  const props: RowProps = { scopeText: 'From all your exams · last 30 attempts', options: OPTIONS, value: ALL_TOPICS, onChange: vi.fn(), ...initial };
  const hook = renderHook(() => {
    const row = WeakSpotsScopeRow(props) as Element;
    const field = allNamed(row, 'ComboBox')[0] as Element | undefined;
    return { row, panel: field === undefined ? null : (ComboBox(field.props as Parameters<typeof ComboBox>[0]) as unknown) };
  });
  const tree = () => hook.result.panel;
  const elements = () => collectElements(tree()) as Element[];
  const trigger = () => elements().find((element) => typeof element.props.accessibilityLabel === 'string' && String(element.props.accessibilityLabel).startsWith('TOPIC'))!;
  const modal = () => allNamed(tree(), 'Modal')[0] as Element;
  const searchBox = () => allNamed(tree(), 'TextInput')[0] as Element;
  const rows = () => elements().filter((element) => (element.props.accessibilityState as { selected?: boolean } | undefined)?.selected !== undefined);
  const rowTexts = () => rows().map((row) => textsIn(row).join(', '));
  return {
    hook,
    props,
    trigger,
    modal,
    rows,
    rowTexts,
    isOpen: () => modal().props.visible === true,
    open: () => (trigger().props.onPress as () => void)(),
    type: (text: string) => (searchBox().props.onChangeText as (value: string) => void)(text),
    query: () => searchBox().props.value as string,
    emptyText: () => textsIn(modal()).find((text) => text.includes('match')),
    androidBack: () => (modal().props.onRequestClose as () => void)(),
    pick: (label: string) => (rows().find((row) => textsIn(row)[0] === label)!.props.onPress as () => void)(),
    rerender: (next: Partial<RowProps>) => {
      Object.assign(props, next);
      hook.rerender();
    },
  };
}

afterEach(() => cleanupHooks());

describe('the TOPIC field, spoken and shown (AC1, AC11)', () => {
  it('is spoken as "TOPIC: All topics" and shows the whole count at the right', () => {
    const field = mountField();
    expect(field.trigger().props).toMatchObject({ accessibilityLabel: 'TOPIC: All topics', accessibilityRole: 'button' });
    expect(textsIn(field.trigger())).toEqual(['All topics', '1,300 attempts']);
  });

  it('is spoken with the chosen topic, never the "Select one" placeholder', () => {
    const field = mountField({ value: 't-geo' });
    expect(field.trigger().props.accessibilityLabel).toBe('TOPIC: Geometry');
    expect(textsIn(field.trigger())).toEqual(['Geometry', '1,250 attempts']);
  });

  it('opens a list of All topics first, then the topics, each read as "{Topic}, {n} attempts" with the chosen one selected', () => {
    const field = mountField({ value: 't-alg' });
    expect(field.isOpen()).toBe(false);
    field.open();
    expect(field.isOpen()).toBe(true);
    expect(field.rowTexts()).toEqual(['All topics, 1,300 attempts', 'Señorita vocab 📚, 1 attempt', 'Geometry, 1,250 attempts', 'Algebra, 42 attempts']);
    expect(field.rows().map((row) => (row.props.accessibilityState as { selected: boolean }).selected)).toEqual([false, false, false, true]);
    expect(field.rows().every((row) => row.props.accessibilityRole === 'button')).toBe(true);
  });

  it('heads the panel with TOPIC and shows "Search topics" in the box', () => {
    const field = mountField();
    field.open();
    expect(textsIn(field.modal())[0]).toBe('TOPIC');
    expect(allNamed(field.modal(), 'TextInput')[0].props).toMatchObject({ placeholder: 'Search topics', autoFocus: true });
  });

  it('offers no "Add" row and no pinned action, whatever is typed', () => {
    const field = mountField();
    field.open();
    field.type('A brand new topic');
    expect(textsIn(field.modal()).some((text) => text.startsWith('Add'))).toBe(false);
    expect(field.rows()).toHaveLength(0);
  });
});

describe('searching in the panel (AC12)', () => {
  it('narrows by title, ignoring case and accents', () => {
    const field = mountField();
    field.open();
    field.type('SENOR');
    expect(field.rowTexts()).toEqual(['Señorita vocab 📚, 1 attempt']);
    field.type('  geo ');
    expect(field.rowTexts()).toEqual(['Geometry, 1,250 attempts']);
  });

  it('shows "No topic matches that." for no match, and every topic again once the box is cleared', () => {
    const field = mountField();
    field.open();
    field.type('zzz');
    expect(field.rows()).toHaveLength(0);
    expect(field.emptyText()).toBe('No topic matches that.');
    const clear = collectElements(field.modal()).find((element) => element.props.accessibilityLabel === 'Clear search') as Element;
    (clear.props.onPress as () => void)();
    expect(field.rows()).toHaveLength(4);
    expect(field.emptyText()).toBeUndefined();
  });

  it('does not match the count hint', () => {
    const field = mountField();
    field.open();
    field.type('1,250');
    expect(field.rows()).toHaveLength(0);
  });

  it('starts with an empty box each time the list opens', () => {
    const field = mountField();
    field.open();
    field.type('geo');
    field.androidBack();
    field.open();
    expect(field.query()).toBe('');
    expect(field.rows()).toHaveLength(4);
  });

  it('searches the fresh options after they change, not the ones it had at mount', () => {
    const field = mountField();
    field.rerender({ options: OPTIONS.filter((option) => option.id !== 't-geo') });
    field.open();
    field.type('geo');
    expect(field.rows()).toHaveLength(0);
    expect(field.emptyText()).toBe('No topic matches that.');
  });
});

describe('choosing and closing (AC2, AC13)', () => {
  it('hands the chosen id to onChange and closes the list', () => {
    const onChange = vi.fn();
    const field = mountField({ onChange });
    field.open();
    field.type('alg');
    field.pick('Algebra');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('t-alg');
    expect(field.isOpen()).toBe(false);
  });

  it('closes the list only on Android back: the choice and the field stay', () => {
    const onChange = vi.fn();
    const field = mountField({ onChange, value: 't-geo' });
    field.open();
    field.type('alg');
    field.androidBack();
    expect(field.isOpen()).toBe(false);
    expect(onChange).not.toHaveBeenCalled();
    expect(field.trigger().props.accessibilityLabel).toBe('TOPIC: Geometry');
  });

  it('keeps the list open and its query through a new value and new options from a read', () => {
    const field = mountField();
    field.open();
    field.type('a');
    field.rerender({ value: 't-alg', scopeText: 'From Algebra · 42 attempts', options: [...OPTIONS] });
    expect(field.isOpen()).toBe(true);
    expect(field.query()).toBe('a');
    expect(field.trigger().props.accessibilityLabel).toBe('TOPIC: Algebra');
  });

  it('hands the ComboBox the same search function while the options are the same, and a new one when they change', () => {
    const field = mountField();
    const searchOf = () => (allNamed(field.hook.result.row, 'ComboBox')[0].props as { search: unknown }).search;
    const first = searchOf();
    field.rerender({ value: 't-geo', scopeText: 'From Geometry · last 30 attempts' });
    expect(searchOf()).toBe(first);
    field.rerender({ options: OPTIONS.slice(0, 2) });
    expect(searchOf()).not.toBe(first);
  });
});

describe('the row with one topic or none to choose (D14, AC1)', () => {
  it('shows the field and its search with one topic: All topics and that topic', () => {
    const field = mountField({ options: OPTIONS.slice(0, 2) });
    field.open();
    expect(field.rowTexts()).toEqual(['All topics, 1,300 attempts', 'Señorita vocab 📚, 1 attempt']);
    field.type('vocab');
    expect(field.rowTexts()).toEqual(['Señorita vocab 📚, 1 attempt']);
  });

  it('hides the field, keeps the scope text unclamped, and keeps the text in the same slot when only All topics is left', () => {
    const withField = mountField({ options: OPTIONS.slice(0, 2) }).hook.result.row as unknown as { props: { children: unknown[] } };
    const onlyAll = mountField({ options: OPTIONS.slice(0, 1), scopeText: 'From all your exams · 2 attempts' });
    const row = onlyAll.hook.result.row as unknown as { props: { children: unknown[] } };
    expect(onlyAll.hook.result.panel).toBeNull();
    expect(allNamed(row, 'ComboBox')).toHaveLength(0);
    expect(textsIn(row)).toEqual(['From all your exams · 2 attempts']);
    expect(allNamed(row, 'Text')[0].props.numberOfLines).toBeUndefined();
    expect(row.props.children).toHaveLength(withField.props.children.length);
    expect(allNamed(row.props.children[1], 'Text')).toHaveLength(1);
  });
});
