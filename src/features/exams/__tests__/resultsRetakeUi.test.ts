import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttemptAnswer, AttemptQuestion } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, byLabel, callComponent, textsIn } = await import('@/testing/elementTree');
const { buildResultItems } = await import('../resultItems');
const { buildRetakeOptions } = await import('../retakeOptions');
const { ResultRow } = await import('../components/ResultRow');
const { ResultsFooter } = await import('../components/ResultsFooter');
const { RetakeQuietButton } = await import('../components/RetakeQuietButton');

type Node = { props: Record<string, unknown> };
const press = (element: Node | undefined) => (element?.props.onPress as () => void)();

const question = (id: string): AttemptQuestion => ({
  id,
  attemptId: 'attempt',
  position: 1,
  type: 'truefalse',
  question: `Question ${id}`,
  point: 1,
  answer: 'true',
  choices: null,
});
const answer = (questionId: string, isFlagged: boolean): AttemptAnswer => ({
  id: `answer-${questionId}`,
  attemptQuestionId: questionId,
  givenAnswer: 'false',
  isCorrect: false,
  isFlagged,
});

afterEach(() => cleanupHooks());

describe('flagged items in the review', () => {
  it('marks a result item as flagged only when its answer was flagged', () => {
    const items = buildResultItems([question('a'), question('b'), question('c')], [answer('a', true), answer('b', false)]);
    expect(items.map((item) => item.isFlagged)).toEqual([true, false, false]);
  });

  it('shows the flag icon and starts the spoken label with "Flagged." on a flagged row', () => {
    const [item] = buildResultItems([question('a')], [answer('a', true)]);
    const tree = renderHook(() => callComponent(ResultRow, { item, onMark: vi.fn() })).result;
    expect(allNamed(tree, 'Icon').some((icon) => icon.props.name === 'flag' && icon.props.size === 16)).toBe(true);
    expect(byLabel(tree, 'Flagged. 1. Question a')).toBeDefined();
  });

  it('draws no flag and keeps the plain label on a row that was not flagged', () => {
    const [item] = buildResultItems([question('a')], [answer('a', false)]);
    const tree = renderHook(() => callComponent(ResultRow, { item, onMark: vi.fn() })).result;
    expect(allNamed(tree, 'Icon').some((icon) => icon.props.name === 'flag')).toBe(false);
    expect(allNamed(tree, 'Text').some((text) => String(text.props.accessibilityLabel ?? '').startsWith('Flagged'))).toBe(false);
  });
});

describe('ResultsFooter', () => {
  const questions = ['a', 'b', 'c', 'd', 'e'].map(question);
  const threeFlagged = buildRetakeOptions(questions, questions.map((item, index) => answer(item.id, index < 3)));
  const render = (options = threeFlagged, isBusy = false, busyMode: 'shuffled' | 'missed' | 'flagged' | null = null, onRetake = vi.fn()) =>
    renderHook(() => callComponent(ResultsFooter, { options, isBusy, busyMode, onRetake })).result;
  const quietButtons = (tree: unknown) => allNamed(tree, 'RetakeQuietButton');

  it('offers the missed and flagged retakes with their counts and costs', () => {
    const [missed, flagged] = quietButtons(render());
    expect(missed.props).toMatchObject({ label: 'Retake the 5 I missed', option: { itemCount: 5, costUnits: 5 } });
    expect(flagged.props).toMatchObject({ label: 'Retake the 3 I flagged', option: { itemCount: 3, costUnits: 3 } });
    expect((flagged.props.leading as Node).props.name).toBe('flag');
    expect(missed.props.leading).toBeUndefined();
  });

  it('hides the flagged button when nothing is flagged', () => {
    const none = buildRetakeOptions(questions, questions.map((item) => answer(item.id, false)));
    expect(quietButtons(render(none)).map((button) => button.props.label)).toEqual(['Retake the 5 I missed']);
  });

  it('hides the flagged button when everything is flagged, and the shuffled retake covers it', () => {
    const everything = buildRetakeOptions(questions, questions.map((item) => answer(item.id, true)));
    expect(quietButtons(render(everything)).map((button) => button.props.label)).toEqual(['Retake the 5 I missed']);
    expect(everything.shuffled.itemCount).toBe(5);
  });

  it('hides the missed button when nothing was missed', () => {
    const rightAnswers = questions.map((item) => ({ ...answer(item.id, item.id === 'a'), givenAnswer: 'true', isCorrect: true }));
    expect(quietButtons(render(buildRetakeOptions(questions, rightAnswers))).map((button) => button.props.label)).toEqual(['Retake the 1 I flagged']);
  });

  it('starts each retake in its own mode', () => {
    const onRetake = vi.fn();
    const tree = render(threeFlagged, false, null, onRetake);
    press(byLabel(tree, 'Retake, shuffled, 1.25 points'));
    const [missed, flagged] = quietButtons(tree);
    press(missed);
    press(flagged);
    expect(onRetake.mock.calls.map(([mode]) => mode)).toEqual(['shuffled', 'missed', 'flagged']);
  });

  it('while a charge runs, spins only the tapped button and disables all three', () => {
    const tree = render(threeFlagged, true, 'flagged');
    const shuffled = byLabel(tree, 'Retake, shuffled, 1.25 points') as unknown as Node;
    const [missed, flagged] = quietButtons(tree);
    expect([shuffled, missed, flagged].map((button) => [button.props.isBusy, button.props.isDisabled])).toEqual([
      [false, true],
      [false, true],
      [true, true],
    ]);
  });

  it('keeps every button free when nothing is charging, even if a button was tapped before', () => {
    const tree = render(threeFlagged, false, 'flagged');
    const shuffled = byLabel(tree, 'Retake, shuffled, 1.25 points') as unknown as Node;
    const buttons = [shuffled, ...quietButtons(tree)];
    expect(buttons.every((button) => button.props.isBusy === false && button.props.isDisabled === false)).toBe(true);
  });

  it('says "point" for exactly 1 point and "points" otherwise on the shuffled button', () => {
    const four = ['a', 'b', 'c', 'd'].map(question);
    const fourTree = render(buildRetakeOptions(four, four.map((item) => answer(item.id, false))));
    expect(byLabel(fourTree, 'Retake, shuffled, 1 point')).toBeDefined();
    expect(textsIn(fourTree)).toContain('1 point');
    expect(byLabel(render(), 'Retake, shuffled, 1.25 points')).toBeDefined();
  });
});

describe('RetakeQuietButton', () => {
  const render = (costUnits: number, itemCount = costUnits, isBusy = false) =>
    callComponent(RetakeQuietButton, { label: `Retake the ${itemCount} I flagged`, option: { itemCount, costUnits }, onPress: vi.fn(), isBusy, isDisabled: false }) as Node;

  it('puts the price in the trailing text and the spoken label', () => {
    const button = render(3);
    expect(button.props.accessibilityLabel).toBe('Retake the 3 I flagged, 0.75 points');
    expect(textsIn(button.props.trailing)).toEqual(['0.75 points']);
  });

  it('says "1 point" at exactly 4 units', () => {
    const button = render(4);
    expect(button.props.accessibilityLabel).toBe('Retake the 4 I flagged, 1 point');
    expect(textsIn(button.props.trailing)).toEqual(['1 point']);
  });

  it('says "25 points" for 100 items', () => {
    expect(render(100).props.accessibilityLabel).toBe('Retake the 100 I flagged, 25 points');
  });
});
