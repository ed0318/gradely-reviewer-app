import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QuestionTypeFilter } from '../questionTypeFilter';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/features/tour/TourTarget', () => import('@/testing/componentStubs'));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/theme/press', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/EmptyState', () => import('@/testing/componentStubs'));
vi.mock('@/components/SearchField', () => import('@/testing/componentStubs'));
vi.mock('@/components/FilterMenuButton', () => import('@/testing/componentStubs'));
vi.mock('@/features/flashcards/components/StudyWithFlashcardsButton', () => ({ StudyWithFlashcardsButton: Object.assign(() => null, { displayName: 'StudyWithFlashcardsButton' }) }));
vi.mock('../components/MakeExamFromTopicButton', () => ({ MakeExamFromTopicButton: Object.assign(() => null, { displayName: 'MakeExamFromTopicButton' }) }));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, callComponent, nameOf, textsIn } = await import('@/testing/elementTree');
const { TopicQuestionControls } = await import('../components/TopicQuestionControls');
const { TopicListEmpty } = await import('../components/TopicListEmpty');
const { TopicFillFooter } = await import('../components/TopicFillFooter');
const { TopicFillSpinner } = await import('../components/TopicFillSpinner');
const { TopicListHeader } = await import('../components/TopicListHeader');
const { SeeTopicProgressLink } = await import('../components/SeeTopicProgressLink');

type Node = { props: Record<string, unknown> };
const call = (node: Node | undefined, name: string, ...args: unknown[]) => (node?.props[name] as (...values: unknown[]) => void)(...args);
const OPTIONS = [
  { value: 'all', label: 'All', count: 40 },
  { value: 'essay', label: 'Essay', count: 3 },
];

afterEach(() => cleanupHooks());
beforeEach(() => vi.clearAllMocks());

describe('TopicQuestionControls', () => {
  const props = { questionCount: 40, filter: 'all' as QuestionTypeFilter, options: OPTIONS, countText: null as string | null, isFilterDisabled: false, onChangeSearch: vi.fn(), onChangeFilter: vi.fn() };
  const draw = (overrides: Partial<typeof props> = {}) => renderHook(() => callComponent(TopicQuestionControls, { ...props, ...overrides })).result;

  it('puts the search with its count in the placeholder beside the filter button', () => {
    const tree = draw();
    expect(allNamed(tree, 'SearchField')[0].props.placeholder).toBe('Search 40 questions');
    expect(allNamed(tree, 'FilterMenuButton')[0].props).toMatchObject({
      value: 'all',
      menuTitle: 'QUESTION TYPE',
      buttonLabel: 'Question type: All',
      buttonHint: 'Opens the question types',
      isActive: false,
      isDisabled: false,
    });
  });

  it('keeps the placeholder for one question and for none', () => {
    expect(allNamed(draw({ questionCount: 1 }), 'SearchField')[0].props.placeholder).toBe('Search 1 question');
    expect(allNamed(draw({ questionCount: 0 }), 'SearchField')[0].props.placeholder).toBe('Search questions');
  });

  it('with a type chosen the button is active and its label says the type', () => {
    const button = allNamed(draw({ filter: 'essay' }), 'FilterMenuButton')[0];
    expect(button.props).toMatchObject({ isActive: true, buttonLabel: 'Question type: Essay' });
  });

  it('can be disabled', () => {
    expect(allNamed(draw({ isFilterDisabled: true }), 'FilterMenuButton')[0].props.isDisabled).toBe(true);
  });

  it('reports a typed search up, and a chosen type up', () => {
    const onChangeSearch = vi.fn();
    const onChangeFilter = vi.fn();
    const tree = draw({ onChangeSearch, onChangeFilter });
    call(allNamed(tree, 'SearchField')[0], 'onChangeText', 'cell');
    expect(onChangeSearch).toHaveBeenCalledWith('cell');
    call(allNamed(tree, 'FilterMenuButton')[0], 'onChange', 'essay');
    expect(onChangeFilter).toHaveBeenCalledWith('essay');
  });

  it('holds the typed text itself', () => {
    const hook = renderHook(() => callComponent(TopicQuestionControls, props));
    call(allNamed(hook.result, 'SearchField')[0], 'onChangeText', 'cell');
    expect(allNamed(hook.result, 'SearchField')[0].props.value).toBe('cell');
  });

  it('draws the count line only when there is one, as a polite live region', () => {
    expect(textsIn(draw())).toEqual([]);
    const tree = draw({ filter: 'essay', countText: '3 of 40 questions · essay' });
    expect(textsIn(tree)).toEqual(['3 of 40 questions · essay']);
    expect(allNamed(tree, 'Text')[0].props.accessibilityLiveRegion).toBe('polite');
  });
});

describe('TopicListEmpty', () => {
  const props = {
    status: 'ready' as 'loading' | 'ready' | 'error',
    filter: 'all' as QuestionTypeFilter,
    isFilling: false,
    hasFillFailed: false,
    isSearching: false,
    totalCount: 40,
    onRetryRead: vi.fn(),
    onRetryFill: vi.fn(),
    onShowAllTypes: vi.fn(),
    onImport: vi.fn(),
    onWrite: vi.fn(),
    isWriting: false,
  };
  const draw = (overrides: Partial<typeof props> = {}) => callComponent(TopicListEmpty, { ...props, ...overrides });
  const emptyTitle = (tree: unknown) => (allNamed(tree, 'EmptyState')[0]?.props.title as string | undefined) ?? null;

  it('loading: a spinner called Loading', () => {
    expect(allNamed(draw({ status: 'loading' }), 'ActivityIndicator')[0].props.accessibilityLabel).toBe('Loading');
  });

  it('a read that failed: the error block, and Try again re-reads', () => {
    const onRetryRead = vi.fn();
    const tree = callComponent(TopicListEmpty, { ...props, status: 'error', onRetryRead }) as Parameters<typeof nameOf>[0];
    expect(nameOf(tree)).toBe('TopicReadError');
    call(tree, 'onRetry');
    expect(onRetryRead).toHaveBeenCalled();
  });

  it('a type still arriving: the spinner with its words, never "No essay questions"', () => {
    const tree = draw({ filter: 'essay', isFilling: true }) as Parameters<typeof nameOf>[0];
    expect(nameOf(tree)).toBe('TopicFillSpinner');
    expect(tree.props.text).toBe('Loading essay questions');
    expect(emptyTitle(tree)).toBeNull();
  });

  it('a fill that failed with no row yet: the error block, and Try again runs the fill again', () => {
    const onRetryFill = vi.fn();
    const onRetryRead = vi.fn();
    const tree = callComponent(TopicListEmpty, { ...props, filter: 'essay', hasFillFailed: true, onRetryFill, onRetryRead }) as Parameters<typeof nameOf>[0];
    expect(nameOf(tree)).toBe('TopicReadError');
    call(tree, 'onRetry');
    expect(onRetryFill).toHaveBeenCalled();
    expect(onRetryRead).not.toHaveBeenCalled();
  });

  it('none of the type: "No essay questions", why, and Show all types', () => {
    const onShowAllTypes = vi.fn();
    const tree = callComponent(TopicListEmpty, { ...props, filter: 'essay', onShowAllTypes });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title: 'No essay questions', subtitle: 'This topic has none yet.' });
    expect(allNamed(tree, 'Button')[0].props.label).toBe('Show all types');
    call(allNamed(tree, 'Button')[0], 'onPress');
    expect(onShowAllTypes).toHaveBeenCalled();
  });

  it('none of the type under a search: the search wording', () => {
    const tree = draw({ filter: 'multiple', isSearching: true });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title: 'No multiple choice questions', subtitle: 'None of them match that search.' });
  });

  it('a search that matches nothing with All chosen: "No matches", no button', () => {
    const tree = draw({ isSearching: true });
    expect(emptyTitle(tree)).toBe('No matches');
    expect(allNamed(tree, 'Button')).toHaveLength(0);
  });

  it('an empty topic leads with Write a question, then Import from Excel (R-6), both full width and live', () => {
    const onImport = vi.fn();
    const onWrite = vi.fn();
    const tree = callComponent(TopicListEmpty, { ...props, totalCount: 0, onImport, onWrite });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title: 'No questions yet', subtitle: 'Write one, or import many from Excel.' });
    const [write, importButton] = allNamed(tree, 'Button');
    expect(write.props).toMatchObject({ label: 'Write a question', accessibilityHint: 'Opens a blank question', isBusy: false });
    expect(write.props.variant).toBeUndefined();
    expect(importButton.props).toMatchObject({ label: 'Import from Excel', variant: 'outline', accessibilityHint: 'Opens the Excel import' });
    expect(allNamed(tree, 'Button')).toHaveLength(2);
    call(write, 'onPress');
    call(importButton, 'onPress');
    expect(onWrite).toHaveBeenCalledTimes(1);
    expect(onImport).toHaveBeenCalledTimes(1);
  });

  it('an empty topic wraps its two buttons in their own tour targets, and a filtered or searched list wraps none', () => {
    const tree = callComponent(TopicListEmpty, { ...props, totalCount: 0 });
    expect(allNamed(tree, 'TourTarget').map((element) => element.props.id)).toEqual(['topic.writeQuestion', 'topic.importExcel']);
    expect(allNamed(draw({ isSearching: true }), 'TourTarget')).toHaveLength(0);
  });

  it('Write a question shows busy while the question is being made', () => {
    const tree = callComponent(TopicListEmpty, { ...props, totalCount: 0, isWriting: true });
    expect(allNamed(tree, 'Button')[0].props.isBusy).toBe(true);
  });

  it('an empty topic with a type still chosen says the topic is empty, not "No essay questions"', () => {
    expect(emptyTitle(draw({ filter: 'essay', totalCount: 0 }))).toBe('No questions yet');
  });
});

describe('TopicFillFooter', () => {
  const props = { filter: 'essay' as QuestionTypeFilter, isFilling: false, hasFillFailed: false, onRetry: vi.fn() };

  it('while filling: the spinner row with its words as its label', () => {
    const tree = callComponent(TopicFillFooter, { ...props, isFilling: true }) as Node;
    expect(tree.props).toMatchObject({ text: 'Loading essay questions' });
    const spinner = callComponent(TopicFillSpinner, tree.props as { text: string });
    expect(allNamed(spinner, 'ActivityIndicator')).toHaveLength(1);
    expect(allNamed(spinner, 'View')[0].props).toMatchObject({ accessibilityLabel: 'Loading essay questions', accessibilityState: { busy: true } });
  });

  it('after a failed page: what went wrong, and Try again as a text button', () => {
    const onRetry = vi.fn();
    const tree = callComponent(TopicFillFooter, { ...props, hasFillFailed: true, onRetry });
    expect(textsIn(tree)).toEqual(["Could not read the rest of the questions"]);
    const button = allNamed(tree, 'Button')[0];
    expect(button.props).toMatchObject({ label: 'Try again', variant: 'quiet' });
    call(button, 'onPress');
    expect(onRetry).toHaveBeenCalled();
  });

  it('draws nothing at All, or when nothing is wrong', () => {
    expect(callComponent(TopicFillFooter, { ...props, filter: 'all', isFilling: true })).toBeNull();
    expect(callComponent(TopicFillFooter, props)).toBeNull();
  });
});

describe('TopicListHeader', () => {
  const controls = { filter: 'all' as const, options: OPTIONS, countText: null, isFilterDisabled: false, onChangeSearch: vi.fn(), onChangeFilter: vi.fn() };
  const draw = (questionCount: number, examCount = 2) =>
    callComponent(TopicListHeader, { questionCount, onMakeExam: vi.fn(), onStudyWithFlashcards: vi.fn(), examCount, onSeeProgress: vi.fn(), controls }) as { props: { children: unknown[] } };
  type Child = { type: { displayName?: string; name?: string }; props: Record<string, unknown> } | false;
  const slots = (tree: { props: { children: unknown[] } }) => tree.props.children as Child[];
  const names = (tree: { props: { children: unknown[] } }) => slots(tree).map((child) => (child ? (child.type.displayName ?? child.type.name) : null));

  it('stacks Make an exam, Study with flashcards, then the search and filter', () => {
    const tree = draw(40);
    // Study with flashcards is wrapped for the tour once it can be tapped.
    expect(names(tree)).toEqual(['MakeExamFromTopicButton', 'TourTarget', 'SeeTopicProgressLink', 'TopicQuestionControls']);
    const [, wrapper, link, controlsNode] = slots(tree) as Array<Exclude<Child, false>>;
    expect(wrapper.props).toMatchObject({ id: 'topic.flashcards', isEnabled: true });
    expect(link.props).toMatchObject({ examCount: 2 });
    expect(controlsNode.props).toMatchObject({ questionCount: 40, filter: 'all' });
  });

  it('an empty topic draws only the tour wrapper (R-6): no Make an exam, no flashcards, no progress link, no search', () => {
    const tree = draw(0);
    expect(names(tree)).toEqual([null, 'TourTarget', null, null]);
    const wrapper = slots(tree)[1] as Exclude<Child, false>;
    expect(wrapper.props).toMatchObject({ id: 'topic.flashcards', isEnabled: false });
    expect(wrapper.props.children).toBe(false);
  });

  it('keeps the same wrapper in the same place from none to one question, so nothing remounts when the first question is added', () => {
    const none = slots(draw(0));
    const one = slots(draw(1));
    expect((none[1] as Exclude<Child, false>).type).toBe((one[1] as Exclude<Child, false>).type);
    expect(none).toHaveLength(one.length);
    expect((one[1] as Exclude<Child, false>).props).toMatchObject({ id: 'topic.flashcards', isEnabled: true });
  });
});

describe('TopicReadError', () => {
  it('says the questions could not be read and offers Try again', async () => {
    const { TopicReadError } = await import('../components/TopicReadError');
    const onRetry = vi.fn();
    const tree = callComponent(TopicReadError, { onRetry });
    expect(allNamed(tree, 'EmptyState')[0].props).toMatchObject({ title: "Couldn't read the questions", subtitle: 'Something went wrong reading them from this phone.' });
    const button = allNamed(tree, 'Button')[0];
    expect(button.props).toMatchObject({ label: 'Try again', variant: 'outline' });
    call(button, 'onPress');
    expect(onRetry).toHaveBeenCalled();
  });
});

describe('SeeTopicProgressLink (redesign R-4)', () => {
  it('is not drawn for a topic with no exam, so it never leads to an empty page', () => {
    expect(callComponent(SeeTopicProgressLink, { examCount: 0, onPress: vi.fn() })).toBeNull();
  });

  it('is a quiet button with the agreed label and hint, and one press calls onPress', () => {
    const onPress = vi.fn();
    const button = allNamed(callComponent(SeeTopicProgressLink, { examCount: 1, onPress }), 'Button')[0];
    expect(button.props).toMatchObject({ label: 'See progress for this topic', variant: 'quiet', accessibilityHint: 'Opens the Progress tab with this topic chosen' });
    (button.props.onPress as () => void)();
    expect(onPress).toHaveBeenCalledTimes(1);
  });

  it('gets the topic\'s exam count and press handler from the header', () => {
    const controls = { filter: 'all' as const, options: OPTIONS, countText: null, isFilterDisabled: false, onChangeSearch: vi.fn(), onChangeFilter: vi.fn() };
    const onSeeProgress = vi.fn();
    const tree = callComponent(TopicListHeader, { questionCount: 3, onMakeExam: vi.fn(), onStudyWithFlashcards: vi.fn(), examCount: 0, onSeeProgress, controls });
    expect(allNamed(tree, 'SeeTopicProgressLink')[0].props).toMatchObject({ examCount: 0, onPress: onSeeProgress });
  });
});
