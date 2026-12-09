import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { TopicQuestion } from '@/db/records';
import type { FlashcardState } from '@/features/study/studyTypes';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('@/features/study/studyFiles', () => ({
  saveFlashcardMark: vi.fn(async () => undefined),
  saveFlashcardPrefs: vi.fn(async () => undefined),
  clearFlashcardMarks: vi.fn(async () => undefined),
  recordStudyActivity: vi.fn(async () => undefined),
}));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert, AccessibilityInfo, lastAlertButtons } = await import('@/testing/reactNativeStub');
const files = await import('@/features/study/studyFiles');
const { useFlashcardSession } = await import('../hooks/useFlashcardSession');

const question = (id: string, order: number): TopicQuestion => ({ id, topicId: 'topic-1', question: `Question ${id}`, point: 1, sortingOrder: order, type: 'identification', answer: id });
const QUESTIONS = [question('a', 1), question('b', 2), question('c', 3)];
const state = (known: string[] = [], prefs: Partial<FlashcardState['prefs']> = {}): FlashcardState => ({ knownIds: new Set(known), prefs: { order: 'in_order', subset: 'all', ...prefs } });
const open = (initial: FlashcardState = state(), random: () => number = () => 0.5) => renderHook(() => useFlashcardSession('topic-1', QUESTIONS, initial, random));
const current = (hook: { result: ReturnType<typeof useFlashcardSession> }) => hook.result.run?.cards[hook.result.run.index]?.id;

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  vi.clearAllMocks();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  warn.mockRestore();
});

describe('useFlashcardSession', () => {
  it('opens on setup with the topic counts and the saved choices', () => {
    const hook = open(state(['a'], { order: 'shuffled' }));
    expect(hook.result.phase).toBe('setup');
    expect(hook.result.counts).toEqual({ total: 3, known: 1, learning: 2 });
    expect(hook.result.prefs).toEqual({ order: 'shuffled', subset: 'all' });
  });

  it('starts a deck in the topic order and shows the first card', () => {
    const hook = open();
    hook.result.start();
    expect(hook.result.phase).toBe('deck');
    expect(hook.result.run?.cards.map((card) => card.id)).toEqual(['a', 'b', 'c']);
  });

  it('starts only the cards still learning when that subset is chosen', () => {
    const hook = open(state(['a'], { subset: 'still_learning' }));
    hook.result.start();
    expect(hook.result.run?.cards.map((card) => card.id)).toEqual(['b', 'c']);
  });

  it('does not start an empty deck', () => {
    const hook = open(state(['a', 'b', 'c'], { subset: 'still_learning' }));
    hook.result.start();
    expect(hook.result.phase).toBe('setup');
  });

  it('shuffles once at start, so the order holds while the student works through it', () => {
    const hook = open(state([], { order: 'shuffled' }), () => 0);
    hook.result.start();
    const order = hook.result.run?.cards.map((card) => card.id);
    expect(order).toEqual(['b', 'c', 'a']);
    hook.result.mark('b', true);
    expect(hook.result.run?.cards.map((card) => card.id)).toEqual(order);
  });

  it('saves each choice as it is made, for the topic', () => {
    const hook = open();
    hook.result.setOrder('shuffled');
    expect(files.saveFlashcardPrefs).toHaveBeenLastCalledWith('topic-1', { order: 'shuffled', subset: 'all' });
    hook.result.setSubset('still_learning');
    expect(files.saveFlashcardPrefs).toHaveBeenLastCalledWith('topic-1', { order: 'shuffled', subset: 'still_learning' });
    expect(hook.result.prefs.subset).toBe('still_learning');
  });

  it('saves a mark, counts one card for today, moves on and announces the next card', () => {
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    expect(files.saveFlashcardMark).toHaveBeenCalledWith('topic-1', 'a', true);
    expect(files.recordStudyActivity).toHaveBeenCalledWith({ day: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), cards: 1 });
    expect(current(hook)).toBe('b');
    expect(hook.result.counts.known).toBe(1);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Knew it. Card 2 of 3.');
    hook.result.mark('b', false);
    expect(files.saveFlashcardMark).toHaveBeenLastCalledWith('topic-1', 'b', false);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenLastCalledWith('Still learning. Card 3 of 3.');
  });

  it('ignores a second mark for a card that already left, so a swipe and a tap never mark two cards', () => {
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    hook.result.mark('a', false);
    expect(files.saveFlashcardMark).toHaveBeenCalledTimes(1);
    expect(current(hook)).toBe('b');
    expect(hook.result.run?.knew).toBe(1);
    expect(hook.result.run?.learning).toBe(0);
  });

  it('ignores a mark when no deck is running', () => {
    const hook = open();
    hook.result.mark('a', true);
    expect(files.saveFlashcardMark).not.toHaveBeenCalled();
  });

  it('ends after the last card with this run\'s counts and the topic\'s state', () => {
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    hook.result.mark('b', false);
    hook.result.mark('c', true);
    expect(hook.result.phase).toBe('end');
    expect(hook.result.run).toMatchObject({ knew: 2, learning: 1 });
    expect(hook.result.counts).toEqual({ total: 3, known: 2, learning: 1 });
  });

  it('studies what is still learning from the end, and saves that choice', () => {
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    hook.result.mark('b', false);
    hook.result.mark('c', false);
    hook.result.studyStillLearning();
    expect(hook.result.phase).toBe('deck');
    expect(hook.result.run?.cards.map((card) => card.id)).toEqual(['b', 'c']);
    expect(files.saveFlashcardPrefs).toHaveBeenLastCalledWith('topic-1', { order: 'in_order', subset: 'still_learning' });
  });

  it('goes back to setup on Start over and keeps the marks', () => {
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    hook.result.startOver();
    expect(hook.result.phase).toBe('setup');
    expect(hook.result.counts.known).toBe(1);
  });

  it('shows a mark that could not be saved, keeps it for this run, and clears the note at the next card', async () => {
    vi.mocked(files.saveFlashcardMark).mockRejectedValueOnce(new Error('disk full'));
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    await settle();
    expect(hook.result.isMarkUnsaved).toBe(true);
    expect(hook.result.counts.known).toBe(1);
    hook.result.mark('b', true);
    expect(hook.result.isMarkUnsaved).toBe(false);
  });

  it('asks before clearing, and clears only on confirm', async () => {
    const hook = open(state(['a', 'b']));
    hook.result.askToClearMarks();
    expect(Alert.alert).toHaveBeenCalledWith('Clear your marks?', 'All 2 cards go back to still learning.', expect.any(Array));
    expect(files.clearFlashcardMarks).not.toHaveBeenCalled();
    lastAlertButtons().find((button) => button.text === 'Clear marks')?.onPress?.();
    await settle();
    expect(files.clearFlashcardMarks).toHaveBeenCalledWith('topic-1');
    expect(hook.result.counts.known).toBe(0);
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Marks cleared');
  });

  it('words the clear question for one card', () => {
    const hook = open(state(['a']));
    hook.result.askToClearMarks();
    expect(vi.mocked(Alert.alert).mock.calls[0][1]).toBe('The 1 card goes back to still learning.');
  });

  it('keeps the marks and says so when they cannot be cleared', async () => {
    vi.mocked(files.clearFlashcardMarks).mockRejectedValueOnce(new Error('disk full'));
    const hook = open(state(['a']));
    hook.result.askToClearMarks();
    lastAlertButtons().find((button) => button.text === 'Clear marks')?.onPress?.();
    await settle();
    expect(hook.result.counts.known).toBe(1);
    expect(Alert.alert).toHaveBeenLastCalledWith('Could not clear your marks', 'Nothing has changed. Try again.');
  });

  it('sets nothing after unmount when a save fails late, and ignores a late swipe', async () => {
    const save = deferred<void>();
    vi.mocked(files.saveFlashcardMark).mockReturnValueOnce(save.promise);
    const hook = open();
    hook.result.start();
    hook.result.mark('a', true);
    hook.unmount();
    save.reject(new Error('late'));
    await settle();
    hook.result.mark('b', true);
    expect(files.saveFlashcardMark).toHaveBeenCalledTimes(1);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
