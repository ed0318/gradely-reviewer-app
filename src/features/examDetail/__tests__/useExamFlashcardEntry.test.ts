import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FooterAction } from '../examDetailView';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/questions', () => ({ countQuestionsByTopic: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { countQuestionsByTopic } = await import('@/db/repositories/questions');
const { useExamFlashcardEntry } = await import('../hooks/useExamFlashcardEntry');

const START: FooterAction = { kind: 'start', attemptId: 'a', itemCount: 30 };
const START_NOW: FooterAction = { kind: 'startNow', attemptId: 'a' };
const CONTINUE: FooterAction = { kind: 'continue', attemptId: 'a', questionNumber: 2, itemCount: 30 };
const RETAKE: FooterAction = { kind: 'retake', sourceAttemptId: 'a', itemCount: 30, costUnits: 30 };

const readCount = vi.mocked(countQuestionsByTopic);

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  readCount.mockResolvedValue(24);
});

describe('useExamFlashcardEntry', () => {
  it.each([
    ['start', START],
    ['startNow', START_NOW],
  ])('reads the topic\'s question count once on focus when the footer is %s', async (_name, footer) => {
    const hook = renderHook(() => useExamFlashcardEntry('t', footer));
    expect(hook.result).toBeNull();
    await settle();
    expect(readCount).toHaveBeenCalledTimes(1);
    expect(readCount).toHaveBeenCalledWith({}, 't');
    expect(hook.result).toEqual({ topicId: 't', cardCount: 24 });
  });

  it.each([
    ['continue', CONTINUE],
    ['retake', RETAKE],
    ['none', { kind: 'none' } as FooterAction],
  ])('reads nothing and offers nothing when the footer is %s', async (_name, footer) => {
    const hook = renderHook(() => useExamFlashcardEntry('t', footer));
    await settle();
    expect(readCount).not.toHaveBeenCalled();
    expect(hook.result).toBeNull();
  });

  it('reads nothing for an exam whose topic is deleted', async () => {
    const hook = renderHook(() => useExamFlashcardEntry(null, START));
    await settle();
    expect(readCount).not.toHaveBeenCalled();
    expect(hook.result).toBeNull();
  });

  it('a topic with 0 questions offers nothing', async () => {
    readCount.mockResolvedValue(0);
    const hook = renderHook(() => useExamFlashcardEntry('t', START));
    await settle();
    expect(hook.result).toBeNull();
  });

  it('reads again when the screen comes back into view, keeps the old count meanwhile, and shows the new one (AC11)', async () => {
    const hook = renderHook(() => useExamFlashcardEntry('t', START));
    await settle();
    expect(hook.result).toEqual({ topicId: 't', cardCount: 24 });
    hook.blur();
    const second = deferred<number>();
    readCount.mockReturnValueOnce(second.promise);
    hook.focus();
    await settle();
    expect(hook.result).toEqual({ topicId: 't', cardCount: 24 });
    second.resolve(25);
    await settle();
    expect(hook.result).toEqual({ topicId: 't', cardCount: 25 });
    hook.blur();
    readCount.mockResolvedValueOnce(0);
    hook.focus();
    await settle();
    expect(hook.result).toBeNull();
  });

  it('drops a late result after the screen lost focus, and sets nothing after unmount', async () => {
    const late = deferred<number>();
    readCount.mockReturnValueOnce(late.promise);
    const hook = renderHook(() => useExamFlashcardEntry('t', START));
    await settle();
    hook.blur();
    late.resolve(9);
    await settle();
    expect(hook.result).toBeNull();
    hook.unmount();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('a failed read hides the entry and logs one warning (AC12)', async () => {
    const failure = new Error('disk');
    readCount.mockRejectedValue(failure);
    const hook = renderHook(() => useExamFlashcardEntry('t', START));
    await settle();
    expect(hook.result).toBeNull();
    expect(console.warn).toHaveBeenCalledWith('[reviewer] exam flashcard count not read', failure);
  });

  it('a failed re-read drops the entry rather than showing a stale count', async () => {
    const hook = renderHook(() => useExamFlashcardEntry('t', START));
    await settle();
    hook.blur();
    readCount.mockRejectedValueOnce(new Error('disk'));
    hook.focus();
    await settle();
    expect(hook.result).toBeNull();
  });
});
