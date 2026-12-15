import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';
import type { TopicQuestion } from '@/db/records';

/**
 * QA, T16 of docs/specs/reviewer-redesign.md (R-7 and Ed's FINAL decision): the edges of Next question that the
 * build's own tests leave out. What counts as "nothing typed" for each type, the type kept after the picker changed
 * it, repeated taps around a no-op or a failure, and a save that throws.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../actions', () => ({ addBlankQuestion: vi.fn() }));

const { AccessibilityInfo } = await import('react-native');
const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks, deferred, settle } = await import('@/testing/hookHarness');
const { addBlankQuestion } = await import('../actions');
const { useNextQuestion } = await import('../hooks/useNextQuestion');

const PLACE = { number: 1, indexInSection: 0, sectionSize: 1 };
// A fresh blank: no wording, and choices with no text (one of only spaces, which is still nothing typed).
const BLANK_MULTIPLE = buildMultipleQuestion({
  id: 'q1',
  topicId: 'topic-1',
  question: '',
  choices: [
    { id: 'q1-a', choiceText: '', isCorrect: true },
    { id: 'q1-b', choiceText: '  ', isCorrect: false },
  ],
});
const IDENTIFICATION: TopicQuestion = { id: 'q3', topicId: 'topic-1', type: 'identification', question: '', point: 1, sortingOrder: 0, answer: 'Mabini' };
const ESSAY: TopicQuestion = { id: 'q4', topicId: 'topic-1', type: 'essay', question: '', point: 5, sortingOrder: 0, answerGuide: 'Name two causes.', lines: 8 };
const TRUE_FALSE_FLIPPED: TopicQuestion = { id: 'q5', topicId: 'topic-1', type: 'truefalse', question: '', point: 1, sortingOrder: 0, answerIsTrue: false };

const draw = (question: TopicQuestion | null, flush: () => Promise<unknown> = vi.fn(async () => undefined)) => {
  const current = { question };
  const hook = renderHook(() => useNextQuestion(current.question, PLACE, flush));
  return { hook, flush, current };
};

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(addBlankQuestion).mockImplementation(async (topicId, _now, type) => ({ ...IDENTIFICATION, id: 'next-id', topicId, type: type ?? 'multiple' }) as TopicQuestion);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Next question on a question with nothing typed (FINAL: keep the cursor, no new draft)', () => {
  it('treats wording of only spaces and line breaks, with blank choices, as nothing typed', async () => {
    const { hook, flush } = draw({ ...BLANK_MULTIPLE, question: '   \n\t ' });
    await hook.result.addNext();
    expect(flush).not.toHaveBeenCalled();
    expect(addBlankQuestion).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('announces nothing new to a screen reader and shows no failure', async () => {
    const { hook } = draw(BLANK_MULTIPLE);
    await hook.result.addNext();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
    expect(hook.result.hasFailed).toBe(false);
    expect(hook.result.isAdding).toBe(false);
  });

  it('a true or false question with only its answer flipped still counts as nothing typed (picking is not typing)', async () => {
    const { hook } = draw(TRUE_FALSE_FLIPPED);
    await hook.result.addNext();
    expect(addBlankQuestion).not.toHaveBeenCalled();
  });

  it('three quick taps on a blank question make nothing, and the button is free again for when wording is typed', async () => {
    const { hook, current } = draw(BLANK_MULTIPLE);
    await Promise.all([hook.result.addNext(), hook.result.addNext(), hook.result.addNext()]);
    expect(addBlankQuestion).not.toHaveBeenCalled();
    current.question = { ...BLANK_MULTIPLE, question: 'Sino ang Utak ng Himagsikan?' };
    hook.rerender();
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'multiple');
  });
});

describe('Next question keeps the type of the question just written', () => {
  it('an identification question with only its answer typed moves on, to a new identification question', async () => {
    const { hook } = draw(IDENTIFICATION);
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'identification');
    expect(router.replace).toHaveBeenCalledWith({ pathname: '/question/[id]', params: { id: 'next-id', swap: '1' } });
  });

  it('an essay with only its answer guide typed moves on, to a new essay', async () => {
    const { hook } = draw(ESSAY);
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'essay');
  });

  it('wording in Filipino with ñ and an emoji counts as typed', async () => {
    const { hook } = draw({ ...BLANK_MULTIPLE, question: 'Ano ang ibig sabihin ng "niño"? 🤔' });
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
  });

  it('uses the type picked in the editor, not the type the question was first read with', async () => {
    const { hook, current } = draw({ ...BLANK_MULTIPLE, question: 'The Philippines has 7,641 islands.' });
    // The picker turned it into true or false: the editor hands the hook its new draft.
    current.question = { id: 'q1', topicId: 'topic-1', type: 'truefalse', question: 'The Philippines has 7,641 islands.', point: 1, sortingOrder: 0, answerIsTrue: true };
    hook.rerender();
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledWith('topic-1', undefined, 'truefalse');
  });

  it('adds to the topic of the question on screen', async () => {
    const { hook } = draw({ ...IDENTIFICATION, topicId: 'topic-ñ' });
    await hook.result.addNext();
    expect(vi.mocked(addBlankQuestion).mock.calls[0][0]).toBe('topic-ñ');
  });
});

describe('Next question when something goes wrong', () => {
  it('a save that throws adds no question, keeps this one on screen and shows the failure', async () => {
    const flush = vi.fn(async () => {
      throw new Error('disk full');
    });
    const { hook } = draw(IDENTIFICATION, flush);
    await hook.result.addNext();
    expect(addBlankQuestion).not.toHaveBeenCalled();
    expect(router.replace).not.toHaveBeenCalled();
    expect(hook.result.hasFailed).toBe(true);
    expect(hook.result.isAdding).toBe(false);
  });

  it('a double tap while a failing add is in flight still makes one attempt, and the retry after it makes one question', async () => {
    const open = deferred<TopicQuestion>();
    vi.mocked(addBlankQuestion).mockReturnValueOnce(open.promise);
    const { hook } = draw(IDENTIFICATION);
    const first = hook.result.addNext();
    const second = hook.result.addNext();
    await settle();
    open.reject(new Error('database is locked'));
    await Promise.all([first, second]);
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result.hasFailed).toBe(true);
    await hook.result.addNext();
    expect(addBlankQuestion).toHaveBeenCalledTimes(2);
    expect(router.replace).toHaveBeenCalledTimes(1);
    expect(hook.result.hasFailed).toBe(false);
  });

  it('does not announce "Question n added" when the add failed', async () => {
    vi.mocked(addBlankQuestion).mockRejectedValueOnce(new Error('database is locked'));
    const { hook } = draw(IDENTIFICATION);
    await hook.result.addNext();
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });

  it('sets no state when the screen has gone before a failure lands', async () => {
    const open = deferred<TopicQuestion>();
    vi.mocked(addBlankQuestion).mockReturnValueOnce(open.promise);
    const { hook } = draw(IDENTIFICATION);
    const pending = hook.result.addNext();
    await settle();
    hook.unmount();
    open.reject(new Error('database is locked'));
    await pending;
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
