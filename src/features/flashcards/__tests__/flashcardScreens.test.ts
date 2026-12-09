import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { FlashcardDeckPrefs, FlashcardState } from '@/features/study/studyTypes';

/**
 * Flashcards as the student meets them: the entry button (AC2.1), Setup with its
 * "know every card" state (AC2.4, AC2.5), the end summary (AC2.6), and the session
 * edges the existing hook tests leave open (a one-card deck, a stale mark of a
 * deleted question, a mark either side of midnight).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/theme/theme', () => import('@/testing/themeStub'));
vi.mock('@/components/Button', () => import('@/testing/componentStubs'));
vi.mock('@/components/Card', () => import('@/testing/componentStubs'));
vi.mock('@/components/Icon', () => import('@/testing/componentStubs'));
vi.mock('@/components/Eyebrow', () => import('@/testing/componentStubs'));
vi.mock('@/components/Segmented', () => import('@/testing/componentStubs'));
vi.mock('@/components/season/SeasonSpot', () => ({ SeasonSpot: Object.assign(() => null, { displayName: 'SeasonSpot' }) }));
vi.mock('@/theme/seasonArt', () => ({ SEASON_ART: null }));
vi.mock('@/features/study/studyFiles', () => ({
  saveFlashcardMark: vi.fn(async () => undefined),
  saveFlashcardPrefs: vi.fn(async () => undefined),
  clearFlashcardMarks: vi.fn(async () => undefined),
  recordStudyActivity: vi.fn(async () => undefined),
}));

const { renderHook, cleanupHooks } = await import('@/testing/hookHarness');
const { allNamed, textsIn, collectElements } = await import('@/testing/elementTree');
const { AccessibilityInfo } = await import('@/testing/reactNativeStub');
const files = await import('@/features/study/studyFiles');
const { StudyWithFlashcardsButton } = await import('../components/StudyWithFlashcardsButton');
const { FlashcardSetup } = await import('../components/FlashcardSetup');
const { FlashcardEnd } = await import('../components/FlashcardEnd');
const { FlashcardAllKnown } = await import('../components/FlashcardAllKnown');
const { useFlashcardSession } = await import('../hooks/useFlashcardSession');

type ButtonProps = { label: string; variant?: string; isDisabled?: boolean; accessibilityLabel?: string; onPress: () => void };
const buttons = (tree: unknown) => allNamed(tree, 'Button').map((element) => element.props as ButtonProps);
const buttonLabels = (tree: unknown) => buttons(tree).map((button) => button.label);
/** Every string in the tree, in text and in props (labels, badges), for a "never says points" check. */
const everyWord = (tree: unknown): string =>
  collectElements(tree)
    .flatMap((element) => Object.values(element.props).filter((value): value is string => typeof value === 'string'))
    .concat(textsIn(tree))
    .join(' | ');

const question = (id: string, order: number): TopicQuestion => ({ id, topicId: 'topic-1', question: `Question ${id}`, point: 1, sortingOrder: order, type: 'identification', answer: id });
const state = (known: string[] = [], prefs: Partial<FlashcardDeckPrefs> = {}): FlashcardState => ({ knownIds: new Set(known), prefs: { order: 'in_order', subset: 'all', ...prefs } });

const originalZone = process.env.TZ;
beforeEach(() => vi.clearAllMocks());
afterEach(() => {
  cleanupHooks();
  vi.useRealTimers();
  if (originalZone === undefined) delete process.env.TZ;
  else process.env.TZ = originalZone;
});

describe('the entry button on the topic screen (AC2.1)', () => {
  it('is on with one question, outlined so Make an exam stays the primary action', () => {
    const tree = renderHook(() => StudyWithFlashcardsButton({ questionCount: 1, onPress: vi.fn() })).result;
    expect(buttons(tree)[0]).toMatchObject({ label: 'Study with flashcards', variant: 'outline', isDisabled: false, accessibilityLabel: 'Study with flashcards' });
  });

  it('is off with no questions, and says why to a screen reader', () => {
    const tree = renderHook(() => StudyWithFlashcardsButton({ questionCount: 0, onPress: vi.fn() })).result;
    expect(buttons(tree)[0]).toMatchObject({ isDisabled: true, accessibilityLabel: 'Study with flashcards. Add a question first.' });
  });

  it('never mentions points, with or without questions (AC2.8)', () => {
    for (const questionCount of [0, 1, 500]) {
      const tree = renderHook(() => StudyWithFlashcardsButton({ questionCount, onPress: vi.fn() })).result;
      expect(everyWord(tree)).not.toMatch(/point|₱|price|cost/i);
    }
  });
});

describe('Setup (AC2.4, AC2.5)', () => {
  const setup = (counts: { total: number; known: number; learning: number }, prefs: Partial<FlashcardDeckPrefs> = {}) => {
    const props = {
      topicTitle: 'Algebra basics',
      counts,
      prefs: { order: 'in_order', subset: 'all', ...prefs } as FlashcardDeckPrefs,
      onChangeOrder: vi.fn(),
      onChangeSubset: vi.fn(),
      onStart: vi.fn(),
      onClearMarks: vi.fn(),
    };
    return { props, tree: renderHook(() => FlashcardSetup(props)).result };
  };

  it('starts with the count of the chosen subset', () => {
    expect(buttonLabels(setup({ total: 24, known: 9, learning: 15 }).tree)).toContain('Start, 24 cards');
    expect(buttonLabels(setup({ total: 24, known: 9, learning: 15 }, { subset: 'still_learning' }).tree)).toContain('Start, 15 cards');
    expect(buttonLabels(setup({ total: 1, known: 0, learning: 1 }).tree)).toContain('Start, 1 card');
  });

  it('offers Clear my marks only once a card is known', () => {
    expect(buttonLabels(setup({ total: 3, known: 0, learning: 3 }).tree)).not.toContain('Clear my marks');
    expect(buttonLabels(setup({ total: 3, known: 1, learning: 2 }).tree)).toContain('Clear my marks');
  });

  it('shows both choices with the subset counts as badges and spoken counts', () => {
    const { tree } = setup({ total: 24, known: 9, learning: 15 });
    const [order, subset] = allNamed(tree, 'Segmented').map((element) => element.props as { value: string; options: Array<{ key: string; badge?: number; accessibilityLabel?: string }> });
    expect(order.value).toBe('in_order');
    expect(order.options.map((option) => option.key)).toEqual(['in_order', 'shuffled']);
    expect(subset.options).toEqual([
      expect.objectContaining({ key: 'all', badge: 24, accessibilityLabel: 'All, 24 cards' }),
      expect.objectContaining({ key: 'still_learning', badge: 15, accessibilityLabel: 'Still learning, 15 cards' }),
    ]);
  });

  it('replaces Start with the "know every card" state when every card is known and Still learning is chosen', () => {
    const { tree, props } = setup({ total: 3, known: 3, learning: 0 }, { subset: 'still_learning' });
    expect(buttonLabels(tree).some((label) => label.startsWith('Start'))).toBe(false);
    const allKnown = allNamed(tree, 'FlashcardAllKnown')[0].props as { onStudyAll: () => void; onClearMarks: () => void };
    allKnown.onStudyAll();
    expect(props.onChangeSubset).toHaveBeenCalledWith('all');
    allKnown.onClearMarks();
    expect(props.onClearMarks).toHaveBeenCalledTimes(1);
  });

  it('keeps Start with All chosen even when every card is known', () => {
    const { tree } = setup({ total: 3, known: 3, learning: 0 });
    expect(buttonLabels(tree)).toContain('Start, 3 cards');
    expect(allNamed(tree, 'FlashcardAllKnown')).toHaveLength(0);
  });

  it('the "know every card" card offers Study all and Clear my marks', () => {
    const tree = renderHook(() => FlashcardAllKnown({ onStudyAll: vi.fn(), onClearMarks: vi.fn() })).result;
    expect(buttonLabels(tree)).toEqual(['Study all', 'Clear my marks']);
    expect(textsIn(tree)).toContain('You know every card');
  });

  it('never mentions points', () => {
    expect(everyWord(setup({ total: 24, known: 9, learning: 15 }).tree)).not.toMatch(/point|₱/i);
  });
});

describe('the end summary (AC2.6)', () => {
  const end = (overrides: Partial<Parameters<typeof FlashcardEnd>[0]> = {}) =>
    renderHook(() =>
      FlashcardEnd({ knew: 15, learning: 9, knownInTopic: 20, totalInTopic: 24, stillLearningInTopic: 4, onStudyStillLearning: vi.fn(), onStartOver: vi.fn(), ...overrides }),
    ).result;

  it("shows this run's counts and the topic line, with Study still learning first and Start over quiet", () => {
    const tree = end();
    expect(textsIn(tree)).toEqual(expect.arrayContaining(['Deck done', '20 of 24 known in this topic']));
    expect(buttons(tree).map((button) => [button.label, button.variant ?? 'primary'])).toEqual([
      ['Study the 4 still learning', 'primary'],
      ['Start over', 'quiet'],
    ]);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Deck done. Knew it 15. Still learning 9. 20 of 24 known in this topic.');
  });

  it('hides Study still learning when nothing is left, and makes Start over the primary button', () => {
    const tree = end({ knew: 24, learning: 0, knownInTopic: 24, stillLearningInTopic: 0 });
    expect(buttons(tree).map((button) => [button.label, button.variant])).toEqual([['Start over', 'primary']]);
  });

  it('never mentions points', () => {
    expect(everyWord(end())).not.toMatch(/point|₱/i);
  });
});

describe('session edges', () => {
  it('ends a one-card deck after one mark, with no "Card 2 of 1" announcement', () => {
    const hook = renderHook(() => useFlashcardSession('topic-1', [question('a', 1)], state(), () => 0.5));
    hook.result.start();
    hook.result.mark('a', false);
    expect(hook.result.phase).toBe('end');
    expect(hook.result.run).toMatchObject({ knew: 0, learning: 1 });
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('ignores a saved mark of a deleted question: counts, Still learning deck and Start count all use the current questions (AC2.7)', () => {
    const questions = [question('a', 1), question('b', 2)];
    const hook = renderHook(() => useFlashcardSession('topic-1', questions, state(['gone', 'a'], { subset: 'still_learning' }), () => 0.5));
    expect(hook.result.counts).toEqual({ total: 2, known: 1, learning: 1 });
    hook.result.start();
    expect(hook.result.run?.cards.map((card) => card.id)).toEqual(['b']);
  });

  it('opens on Setup for a topic whose every saved mark belongs to deleted questions', () => {
    const hook = renderHook(() => useFlashcardSession('topic-1', [question('a', 1)], state(['gone-1', 'gone-2'], { subset: 'still_learning' }), () => 0.5));
    expect(hook.result.counts).toEqual({ total: 1, known: 0, learning: 1 });
    hook.result.start();
    expect(hook.result.phase).toBe('deck');
  });

  it("counts a card marked at 11:59 PM for that day and the next card, after midnight, for the new day (AC4.5)", () => {
    process.env.TZ = 'Asia/Manila';
    vi.useFakeTimers({ toFake: ['Date'] });
    const hook = renderHook(() => useFlashcardSession('topic-1', [question('a', 1), question('b', 2)], state(), () => 0.5));
    hook.result.start();
    vi.setSystemTime(new Date('2026-12-09T23:59:59+08:00'));
    hook.result.mark('a', true);
    vi.setSystemTime(new Date('2026-12-10T00:00:01+08:00'));
    hook.result.mark('b', true);
    expect(vi.mocked(files.recordStudyActivity).mock.calls.map(([activity]) => activity)).toEqual([
      { day: '2026-12-09', cards: 1 },
      { day: '2026-12-10', cards: 1 },
    ]);
  });

  it('counts each mark once for the goal, including a card marked again on a second pass', () => {
    const hook = renderHook(() => useFlashcardSession('topic-1', [question('a', 1)], state(), () => 0.5));
    hook.result.start();
    hook.result.mark('a', false);
    hook.result.startOver();
    hook.result.start();
    hook.result.mark('a', true);
    expect(files.recordStudyActivity).toHaveBeenCalledTimes(2);
    expect(files.saveFlashcardMark).toHaveBeenLastCalledWith('topic-1', 'a', true);
    expect(hook.result.counts.known).toBe(1);
  });

  it('leaves the end on Study still learning when the run marked every card known', () => {
    const hook = renderHook(() => useFlashcardSession('topic-1', [question('a', 1)], state(), () => 0.5));
    hook.result.start();
    hook.result.mark('a', true);
    hook.result.studyStillLearning();
    expect(hook.result.phase).toBe('end');
    expect(files.saveFlashcardPrefs).toHaveBeenLastCalledWith('topic-1', { order: 'in_order', subset: 'still_learning' });
  });
});
