import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';
import type { TopicQuestion } from '@/db/records';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../actions', () => ({ addBlankQuestion: vi.fn() }));

const { AccessibilityInfo } = await import('react-native');
const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks, deferred, settle } = await import('@/testing/hookHarness');
const { addBlankQuestion } = await import('../actions');
const { useNextQuestion } = await import('../hooks/useNextQuestion');
const { describeNextQuestionAdded } = await import('../nextQuestionPlan');

const WRITTEN = buildMultipleQuestion({ id: 'q1', topicId: 'topic-1', question: 'What is 2 + 2?' });
const TRUE_FALSE: TopicQuestion = { id: 'q2', topicId: 'topic-1', type: 'truefalse', question: 'The sky is blue.', point: 1, sortingOrder: 0, answerIsTrue: true };
const BLANK_TRUE_FALSE: TopicQuestion = { ...TRUE_FALSE, question: '' };
const PLACE = { number: 3, indexInSection: 1, sectionSize: 4 };

const draw = (question: TopicQuestion | null, flush = vi.fn(async () => undefined)) => ({ hook: renderHook(() => useNextQuestion(question, PLACE, flush)), flush });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(addBlankQuestion).mockResolvedValue({ ...TRUE_FALSE, id: 'next-id', question: '' });
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Next question', () => {
  it('saves first, then adds a blank question of the same type to the same topic and replaces this screen with it', async () => {
    const order: string[] = [];
    const flush = vi.fn(async () => void order.push('flush'));
    vi.mocked(addBlankQuestion).mockImplementation(async () => {
      order.push('add');
      return { ...TRUE_FALSE, id: 'next-id', question: '' };
    });
    const { hook } = draw(TRUE_FALSE, flush);
    await hook.result.addNext();
    expect(order).toEqual(['flush', 'add']);
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'truefalse');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/question/[id]', params: { id: 'next-id', swap: '1' } });
    expect(router.push).not.toHaveBeenCalled();
  });

  it('keeps multiple choice for a multiple choice question', async () => {
    const { hook } = draw(WRITTEN);
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'multiple');
  });

  it('tells a screen reader which number the new question has: the end of the section, one higher', async () => {
    const { hook } = draw(WRITTEN);
    await hook.result.addNext();
    // Number 3 is second of four in its section, so the section ends at 5 and the new one is 6.
    expect(AccessibilityInfo.announceForAccessibility).toHaveBeenCalledWith('Question 6 added');
    expect(describeNextQuestionAdded(PLACE)).toBe('Question 6 added');
    expect(describeNextQuestionAdded(null)).toBe('Question added');
  });

  it('a double tap makes one question, and the button is busy meanwhile', async () => {
    const open = deferred<TopicQuestion>();
    vi.mocked(addBlankQuestion).mockReturnValue(open.promise);
    const { hook } = draw(WRITTEN);
    const first = hook.result.addNext();
    const second = hook.result.addNext();
    await settle();
    expect(hook.result.isAdding).toBe(true);
    open.resolve({ ...WRITTEN, id: 'next-id', question: '' });
    await Promise.all([first, second]);
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(hook.result.isAdding).toBe(false);
  });

  it('a question with nothing typed keeps the cursor and makes no new draft', async () => {
    const { hook, flush } = draw(BLANK_TRUE_FALSE);
    await hook.result.addNext();
    expect(addBlankQuestion).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(flush).not.toHaveBeenCalled();
    expect(hook.result.isAdding).toBe(false);
  });

  it('does nothing before the question has been read', async () => {
    const { hook } = draw(null);
    await hook.result.addNext();
    expect(addBlankQuestion).not.toHaveBeenCalled();
  });

  it('a question with a problem still moves on, and is saved as it stands', async () => {
    const noAnswer = buildMultipleQuestion({ id: 'q9', topicId: 'topic-1', question: '' });
    if (noAnswer.type !== 'multiple') throw new Error('fixture');
    const withChoiceText = { ...noAnswer, choices: noAnswer.choices.map((choice, index) => (index === 0 ? { ...choice, choiceText: 'Four', isCorrect: false } : choice)) };
    const { hook, flush } = draw(withChoiceText);
    await hook.result.addNext();
    expect(flush).toHaveBeenCalledTimes(1);
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
  });

  it('when adding fails the question stays, the failure shows, and the next tap tries again', async () => {
    vi.mocked(addBlankQuestion).mockRejectedValueOnce(new Error('database is locked'));
    const { hook } = draw(WRITTEN);
    await hook.result.addNext();
    expect(router.replace).not.toHaveBeenCalled();
    expect(hook.result.hasFailed).toBe(true);
    expect(hook.result.isAdding).toBe(false);
    await hook.result.addNext();
    expect(hook.result.hasFailed).toBe(false);
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('sets no state after the screen has gone', async () => {
    const open = deferred<TopicQuestion>();
    vi.mocked(addBlankQuestion).mockReturnValue(open.promise);
    const { hook } = draw(WRITTEN);
    const pending = hook.result.addNext();
    hook.unmount();
    open.resolve({ ...WRITTEN, id: 'next-id' });
    await pending;
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
