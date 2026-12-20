import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/InfoNote', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Divider', () => import('@/testing/componentStubs'));
vi.mock('@/components/Row', () => import('@/testing/componentStubs'));

const { allNamed, callComponent, textsIn } = await import('@/testing/elementTree');
const { TemplateSetRow } = await import('../components/TemplateSetRow');
const { TemplateQuestionRow } = await import('../components/TemplateQuestionRow');
const { TemplateImportFooter } = await import('../components/TemplateImportFooter');
const { TemplateSubjectList } = await import('../components/TemplateSubjectList');

const setProps = { templateId: 'a', title: 'Algebra basics', questionCount: 20, alreadyInCount: 0, tickState: 'none' as const, isExpanded: false, onToggle: vi.fn(), onExpand: vi.fn() };
const checkbox = (tree: unknown) => allNamed(tree, 'Pressable').find((element) => element.props.accessibilityRole === 'checkbox');

describe('a set row', () => {
  it('reads as a checkbox that is unchecked, mixed or checked, and toggles by its id', () => {
    for (const [tickState, checked] of [['none', false], ['some', 'mixed'], ['all', true]] as const) {
      const box = checkbox(callComponent(TemplateSetRow, { ...setProps, tickState }));
      expect(box?.props.accessibilityState).toEqual({ checked, disabled: false });
    }
    const box = checkbox(callComponent(TemplateSetRow, setProps));
    (box?.props.onPress as () => void)();
    expect(setProps.onToggle).toHaveBeenCalledWith('a');
  });

  it('says how many are already in, and is off when every question is', () => {
    const some = callComponent(TemplateSetRow, { ...setProps, alreadyInCount: 5, tickState: 'some' as const });
    expect(textsIn(some)).toContain('20 questions, 5 already in this topic');
    const all = callComponent(TemplateSetRow, { ...setProps, alreadyInCount: 20, tickState: 'all' as const });
    expect(textsIn(all)).toContain('All 20 already in this topic');
    expect(checkbox(all)?.props.accessibilityState).toEqual({ checked: true, disabled: true });
  });

  it('has a separate arrow button that says show or hide and carries the expanded state', () => {
    const closed = allNamed(callComponent(TemplateSetRow, setProps), 'Pressable').find((element) => element.props.accessibilityRole === 'button');
    expect(closed?.props).toMatchObject({ accessibilityLabel: 'Show questions in Algebra basics', accessibilityState: { expanded: false } });
    const open = allNamed(callComponent(TemplateSetRow, { ...setProps, isExpanded: true }), 'Pressable').find((element) => element.props.accessibilityRole === 'button');
    expect(open?.props).toMatchObject({ accessibilityLabel: 'Hide questions in Algebra basics', accessibilityState: { expanded: true } });
    (closed?.props.onPress as () => void)();
    expect(setProps.onExpand).toHaveBeenCalledWith('a');
  });
});

describe('a question row', () => {
  const questionProps = { itemId: 'a-0001', number: 3, text: '2 + 2 = 4', isTicked: false, isAlreadyIn: false, onToggle: vi.fn() };

  it('is a checkbox with its checked state, and toggles by its id', () => {
    const tree = callComponent(TemplateQuestionRow, { ...questionProps, isTicked: true });
    expect(checkbox(tree)?.props.accessibilityState).toEqual({ checked: true, disabled: false });
    (checkbox(tree)?.props.onPress as () => void)();
    expect(questionProps.onToggle).toHaveBeenCalledWith('a-0001');
  });

  it('shows Already in this topic as ticked and disabled', () => {
    const tree = callComponent(TemplateQuestionRow, { ...questionProps, isTicked: true, isAlreadyIn: true });
    expect(checkbox(tree)?.props).toMatchObject({ disabled: true, accessibilityState: { checked: true, disabled: true } });
    expect(textsIn(tree)).toContain('Already in this topic');
  });
});

describe('the import footer and the subject list', () => {
  it('passes the label, off and busy state, and the error above the button', () => {
    const tree = callComponent(TemplateImportFooter, { label: 'Import 35 questions', isDisabled: false, isBusy: true, error: 'Could not add the questions. Nothing was changed. Try again.', onImport: vi.fn() });
    expect(allNamed(tree, 'Button')[0].props).toMatchObject({ label: 'Import 35 questions', isDisabled: false, isBusy: true });
    expect(allNamed(tree, 'InfoNote')[0].props.text).toBe('Could not add the questions. Nothing was changed. Try again.');
    expect(allNamed(callComponent(TemplateImportFooter, { label: 'Import questions', isDisabled: true, isBusy: false, error: null, onImport: vi.fn() }), 'InfoNote')).toHaveLength(0);
  });

  it('puts the topic-limit line above the button, before a failed write\'s message, with Import off', () => {
    const line = 'You picked 60, but this topic has room for 40. Untick 20 to continue.';
    const tree = callComponent(TemplateImportFooter, { label: 'Import 60 questions', isDisabled: true, isBusy: false, error: 'Could not add the questions. Nothing was changed. Try again.', limitNote: line, onImport: vi.fn() });
    expect(allNamed(tree, 'InfoNote').map((note) => note.props.text)).toEqual([line, 'Could not add the questions. Nothing was changed. Try again.']);
    expect(allNamed(tree, 'Button')[0].props.isDisabled).toBe(true);
  });

  it('lists each subject with its counts and opens it by key', () => {
    const open = vi.fn();
    const tree = callComponent(TemplateSubjectList, { subjects: [{ subjectKey: 'hs-mathematics', subject: 'Mathematics', setCount: 3, questionCount: 60 }], onOpen: open });
    const row = allNamed(tree, 'Row')[0];
    expect(row.props).toMatchObject({ title: 'Mathematics', subtitle: '3 sets · 60 questions', showChevron: true });
    (row.props.onPress as () => void)();
    expect(open).toHaveBeenCalledWith('hs-mathematics');
  });
});
