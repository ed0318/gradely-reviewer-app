import { describe, expect, it, vi } from 'vitest';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { renderHook } = await import('@/testing/hookHarness');
const { TemplateGradePicker } = await import('../components/TemplateGradePicker');
const { TemplateGradeNote } = await import('../components/TemplateGradeNote');
const { TemplateSetRow } = await import('../components/TemplateSetRow');
const { TemplateBrowseSetRow } = await import('../components/TemplateBrowseSetRow');

type Segmentation = { options: Array<{ key: string; label: string; accessibilityLabel: string }>; value: string; onChange: (key: string) => void };
const segmentedOf = (tree: unknown) => allNamed(tree, 'Segmented')[0].props as unknown as Segmentation;

describe('the grade picker', () => {
  it('offers All and the given grades, shows the bare number and speaks "Grade N" / "All grades", with no wrapping at large text', () => {
    const tree = renderHook(() => callComponent(TemplateGradePicker, { grades: [7, 8, 11], grade: 8, onChoose: vi.fn() })).result;
    expect(textsIn(tree)).toContain('GRADE');
    const { options, value } = segmentedOf(tree);
    expect(options.map((option) => option.label)).toEqual(['All', '7', '8', '11']);
    expect(options.map((option) => option.accessibilityLabel)).toEqual(['All grades', 'Grade 7', 'Grade 8', 'Grade 11']);
    expect(value).toBe('8');
    expect(allNamed(tree, 'Segmented')[0].props.wrapAtLargeText).toBeUndefined();
  });

  it('selects All for no grade, and reports the grade (or null for All) when an option is tapped', () => {
    const onChoose = vi.fn();
    const tree = renderHook(() => callComponent(TemplateGradePicker, { grades: [7, 8], grade: null, onChoose })).result;
    const picker = segmentedOf(tree);
    expect(picker.value).toBe('all');
    picker.onChange('7');
    expect(onChoose).toHaveBeenLastCalledWith(7);
    picker.onChange('all');
    expect(onChoose).toHaveBeenLastCalledWith(null);
  });
});

describe('the grade note', () => {
  it('says which grade is shown and has a button that shows all grades', () => {
    const onShowAll = vi.fn();
    const tree = callComponent(TemplateGradeNote, { grade: 5, onShowAll });
    expect(textsIn(tree)).toEqual(['Showing Grade 5 only', 'Show all grades']);
    const button = allNamed(tree, 'Pressable')[0].props;
    expect(button).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Show all grades' });
    (button.onPress as () => void)();
    expect(onShowAll).toHaveBeenCalledOnce();
  });
});

describe('the set rows with grades', () => {
  const base = { templateId: 'a', title: 'Set A', questionCount: 20, isExpanded: false, onToggle: vi.fn() };

  it('show the grades after the count and read them in the spoken label (picker)', () => {
    const tree = callComponent(TemplateSetRow, { ...base, alreadyInCount: 5, tickState: 'some' as const, gradesText: 'Grades 4 to 6', onExpand: vi.fn() });
    expect(textsIn(tree)).toContain('20 questions, 5 already in this topic · Grades 4 to 6');
    expect(allNamed(tree, 'Pressable').find((element) => element.props.accessibilityRole === 'checkbox')?.props.accessibilityLabel).toBe('Set A, 20 questions, 5 already in this topic · Grades 4 to 6');
  });

  it('show the grades after the count and read them in the spoken label (browse), and look as before with none', () => {
    const tree = callComponent(TemplateBrowseSetRow, { ...base, gradesText: 'Grade 5', isFirst: true, isLast: true });
    expect(textsIn(tree)).toContain('20 questions · Grade 5');
    expect(allNamed(tree, 'Pressable')[0].props.accessibilityLabel).toBe('Show questions in Set A, 20 questions, Grade 5');
    const plain = callComponent(TemplateBrowseSetRow, { ...base, isFirst: true, isLast: true });
    expect(textsIn(plain)).toContain('20 questions');
    expect(allNamed(plain, 'Pressable')[0].props.accessibilityLabel).toBe('Show questions in Set A, 20 questions');
  });
});
