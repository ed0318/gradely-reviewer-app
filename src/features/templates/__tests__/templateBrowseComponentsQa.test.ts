import { describe, expect, it, vi } from 'vitest';

/** QA (T4) for Settings → From Gradely → Question templates: the read-only rows, the shared board picker, the words (AC6, AC7, AC8, AC11, AC12). */
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
// Colours and fonts read as their own token names, so a test can tell `color.ok` from `color.ink`.
vi.mock('@/theme/theme', () => {
  const named = new Proxy({}, { get: (_target, key) => String(key) });
  const sized = new Proxy({}, { get: () => 8 });
  return { color: named, font: named, space: sized, radius: sized };
});
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));

const { allNamed, byLabel, callComponent, textOf, textsIn } = await import('@/testing/elementTree');
const { TemplateBrowseSetRow } = await import('../components/TemplateBrowseSetRow');
const { TemplateBrowseQuestionRow } = await import('../components/TemplateBrowseQuestionRow');
const { TemplateBrowseChoice } = await import('../components/TemplateBrowseChoice');
const { TemplateBoardPicker } = await import('../components/TemplateBoardPicker');
const { describeBrowseSetLabel, describeChoiceLabel, describeQuestionLabel, describeTrueFalseAnswer } = await import('../templateBrowseWords');
const { buildFaqSections } = await import('@/features/faq/faqEntries');

type Style = Record<string, unknown>;
const flatten = (style: unknown): Style => (Array.isArray(style) ? Object.assign({}, ...style.map(flatten)) : style && typeof style === 'object' ? (style as Style) : {});
const noTextIsCut = (tree: unknown) => allNamed(tree, 'Text').every((text) => text.props.numberOfLines === undefined);

const setProps = { templateId: 'hs-math-01', title: 'Linear equations', questionCount: 20, isExpanded: false, onToggle: vi.fn() };
const choices = [
  { letter: 'A', text: '3', isCorrect: false },
  { letter: 'B', text: '4', isCorrect: true },
  { letter: 'C', text: '5', isCorrect: false },
  { letter: 'D', text: '22', isCorrect: false },
];

describe('a browse set row (AC6, AC12)', () => {
  it('is one full-width button that says show or hide, keeps the count in its spoken label and carries the expanded state', () => {
    const closed = callComponent(TemplateBrowseSetRow, setProps);
    const button = allNamed(closed, 'Pressable')[0];
    expect(allNamed(closed, 'Pressable')).toHaveLength(1);
    expect(button.props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: 'Show questions in Linear equations, 20 questions', accessibilityState: { expanded: false } });
    const open = allNamed(callComponent(TemplateBrowseSetRow, { ...setProps, isExpanded: true }), 'Pressable')[0];
    expect(open.props).toMatchObject({ accessibilityLabel: 'Hide questions in Linear equations, 20 questions', accessibilityState: { expanded: true } });
  });

  it('toggles by its set id', () => {
    const onToggle = vi.fn();
    (allNamed(callComponent(TemplateBrowseSetRow, { ...setProps, onToggle }), 'Pressable')[0].props.onPress as () => void)();
    expect(onToggle).toHaveBeenCalledWith('hs-math-01');
  });

  it('shows the title over "N questions", swaps the chevron and has no checkbox', () => {
    const closed = callComponent(TemplateBrowseSetRow, setProps);
    expect(textsIn(closed)).toEqual(['Linear equations', '20 questions']);
    expect(allNamed(closed, 'Icon')[0].props.name).toBe('expandMore');
    expect(allNamed(callComponent(TemplateBrowseSetRow, { ...setProps, isExpanded: true }), 'Icon')[0].props.name).toBe('chevronUp');
    expect(allNamed(closed, 'Pressable').map((element) => element.props.accessibilityRole)).not.toContain('checkbox');
  });

  it('is at least 44 pt tall with a 48 pt chevron slot, and wraps a long title at large text', () => {
    const button = allNamed(callComponent(TemplateBrowseSetRow, setProps), 'Pressable')[0];
    const style = flatten((button.props.style as (state: { pressed: boolean }) => unknown)({ pressed: false }));
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(style.height).toBeUndefined();
    const slot = allNamed(callComponent(TemplateBrowseSetRow, setProps), 'View').find((view) => flatten(view.props.style).width === 48);
    expect(slot).toBeDefined();
    expect(noTextIsCut(callComponent(TemplateBrowseSetRow, { ...setProps, title: 'A very long set title '.repeat(6) }))).toBe(true);
  });
});

describe('a browse question row (AC7, AC8, AC12)', () => {
  it('shows "N. question" in full and speaks "Question N, question"', () => {
    const text = 'Which number makes x + 3 = 7 true? '.repeat(5).trim();
    const tree = callComponent(TemplateBrowseQuestionRow, { number: 3, text, type: 'multiple', choices, answerIsTrue: null });
    const question = allNamed(tree, 'Text')[0];
    expect(textOf(question)).toBe(`3. ${text}`);
    expect(question.props.accessibilityLabel).toBe(`Question 3, ${text}`);
    expect(noTextIsCut(tree)).toBe(true);
  });

  it('lists the four choices A to D with only the right one marked', () => {
    const tree = callComponent(TemplateBrowseQuestionRow, { number: 1, text: '2 + 2', type: 'multiple', choices, answerIsTrue: null });
    const shown = allNamed(tree, 'TemplateBrowseChoice').map((choice) => choice.props);
    expect(shown.map((choice) => choice.letter)).toEqual(['A', 'B', 'C', 'D']);
    expect(shown.filter((choice) => choice.isCorrect).map((choice) => choice.letter)).toEqual(['B']);
    expect(byLabel(tree, 'Answer: True')).toBeUndefined();
  });

  it('shows one "Answer: True" or "Answer: False" line with the check in ok for a true or false question, and no choices', () => {
    for (const [answerIsTrue, line] of [[true, 'Answer: True'], [false, 'Answer: False']] as const) {
      const tree = callComponent(TemplateBrowseQuestionRow, { number: 2, text: 'The sun is a star.', type: 'truefalse', choices: [], answerIsTrue });
      const answer = byLabel(tree, line);
      expect(answer?.props.accessible).toBe(true);
      expect(allNamed(answer, 'Icon')[0].props).toMatchObject({ name: 'check', color: 'ok' });
      expect(textOf(allNamed(answer, 'Text')[0])).toBe(line);
      expect(allNamed(tree, 'TemplateBrowseChoice')).toHaveLength(0);
    }
  });

  it('has nothing to tap or tick', () => {
    const multiple = callComponent(TemplateBrowseQuestionRow, { number: 1, text: '2 + 2', type: 'multiple', choices, answerIsTrue: null });
    const trueFalse = callComponent(TemplateBrowseQuestionRow, { number: 1, text: 'Yes?', type: 'truefalse', choices: [], answerIsTrue: true });
    for (const tree of [multiple, trueFalse]) {
      expect(allNamed(tree, 'Pressable')).toHaveLength(0);
      expect(allNamed(tree, 'Button')).toHaveLength(0);
    }
  });
});

describe('a browse choice (AC7)', () => {
  it('marks the right choice by icon, weight and words, never colour alone, with the icon hidden from the reader', () => {
    const tree = callComponent(TemplateBrowseChoice, { letter: 'B', text: 'Manila', isCorrect: true });
    expect(byLabel(tree, 'Choice B, Manila, correct answer')?.props.accessible).toBe(true);
    expect(allNamed(tree, 'Icon')[0].props).toMatchObject({ name: 'check', size: 16, color: 'ok' });
    const slot = allNamed(tree, 'View').filter((view) => allNamed(view.props.children, 'Icon').length > 0).at(-1);
    expect(slot?.props).toMatchObject({ accessibilityElementsHidden: true, importantForAccessibility: 'no-hide-descendants' });
    const [letter, words] = allNamed(tree, 'Text');
    expect(textOf(letter)).toBe('B.');
    expect(flatten(words.props.style)).toMatchObject({ fontFamily: 'rowTitle', color: 'ok' });
  });

  it('leaves a wrong choice plain, with an empty slot so the texts line up', () => {
    const tree = callComponent(TemplateBrowseChoice, { letter: 'A', text: 'Cebu', isCorrect: false });
    expect(byLabel(tree, 'Choice A, Cebu')).toBeDefined();
    expect(allNamed(tree, 'Icon')).toHaveLength(0);
    const words = allNamed(tree, 'Text')[1];
    expect(flatten(words.props.style)).toMatchObject({ fontFamily: 'uiRegular', color: 'ink' });
    expect(noTextIsCut(tree)).toBe(true);
  });
});

describe('the shared board picker (AC4, AC11, AC12)', () => {
  it('labels the four boards, shows the given board, wraps at large text and hands back the pick', () => {
    const onChoose = vi.fn();
    const tree = callComponent(TemplateBoardPicker, { board: 'cse', onChoose });
    expect(textsIn(tree)).toEqual(['BOARD EXAM']);
    const segmented = allNamed(tree, 'Segmented')[0];
    expect(segmented.props).toMatchObject({ value: 'cse', wrapAtLargeText: true });
    expect(segmented.props.options).toEqual([
      { key: 'let', label: 'LET' },
      { key: 'cse', label: 'CSE' },
      { key: 'nle', label: 'Nursing' },
      { key: 'cpale', label: 'CPA' },
    ]);
    (segmented.props.onChange as (key: string) => void)('nle');
    expect(onChoose).toHaveBeenCalledWith('nle');
  });
});

describe('the browse words (T2)', () => {
  it('speak choices, the true or false answer, the question and the set exactly as written', () => {
    expect(describeChoiceLabel('B', 'Mabini', false)).toBe('Choice B, Mabini');
    expect(describeChoiceLabel('C', 'Señora Niña 😊', true)).toBe('Choice C, Señora Niña 😊, correct answer');
    expect(describeTrueFalseAnswer(true)).toBe('Answer: True');
    expect(describeTrueFalseAnswer(false)).toBe('Answer: False');
    expect(describeQuestionLabel(3, 'What is 2 + 2?')).toBe('Question 3, What is 2 + 2?');
    expect(describeBrowseSetLabel('Fractions', 1, false, null)).toBe('Show questions in Fractions, 1 question');
    expect(describeBrowseSetLabel('Fractions', 30, true, null)).toBe('Hide questions in Fractions, 30 questions');
  });

  it('point the FAQ to Settings → From Gradely → Question templates, right after the import sentence', () => {
    const answer = buildFaqSections(false)
      .flatMap((section) => section.entries)
      .find((entry) => entry.q === 'What are question templates?')?.a;
    expect(answer).toContain('and pick the ones you want. To look through them first, go to Settings → From Gradely → Question templates. Board exam');
    expect(answer).toMatch(/Importing works without internet and sends nothing to us\.$/);
  });
});
