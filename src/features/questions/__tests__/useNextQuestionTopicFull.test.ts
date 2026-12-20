import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../actions', () => ({ addBlankQuestion: vi.fn() }));

const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks, deferred, settle } = await import('@/testing/hookHarness');
const { addBlankQuestion } = await import('../actions');
const { useNextQuestion } = await import('../hooks/useNextQuestion');

const WRITTEN = buildMultipleQuestion({ id: 'q1', topicId: 'topic-1', question: 'What is 2 + 2?' });
const NEXT = buildMultipleQuestion({ id: 'q2', topicId: 'topic-1', question: '' });
const draw = (flush = vi.fn(async () => undefined)) => ({ flush, hook: renderHook(() => useNextQuestion(WRITTEN, { number: 99, indexInSection: 98, sectionSize: 99 }, flush)) });

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Next question at the limit (AC25)', () => {
  it('saves the current question first, then says the topic is full and opens nothing', async () => {
    const order: string[] = [];
    const flush = vi.fn(async () => void order.push('flush'));
    vi.mocked(addBlankQuestion).mockImplementation(async () => {
      order.push('add');
      return null;
    });
    const { hook } = draw(flush);
    await hook.result.addNext();
    expect(order).toEqual(['flush', 'add']);
    expect(hook.result.hasFailed).toBe(true);
    expect(hook.result.errorText).toBe('This topic is full. A topic holds up to 100 questions. Delete some, or make another topic.');
    expect(hook.result.isAdding).toBe(false);
    expect(router.replace).not.toHaveBeenCalled();
  });

  it('clears the message on the next tap, and opens the next question once there is room again', async () => {
    vi.mocked(addBlankQuestion).mockResolvedValueOnce(null).mockResolvedValueOnce(NEXT);
    const { hook } = draw();
    await hook.result.addNext();
    await hook.result.addNext();
    expect(hook.result.errorText).toBeNull();
    expect(router.replace).toHaveBeenCalledTimes(1);
  });

  it('asks for one blank question for two quick taps at 99', async () => {
    const write = deferred<typeof NEXT | null>();
    vi.mocked(addBlankQuestion).mockReturnValue(write.promise);
    const { hook } = draw();
    const addNext = hook.result.addNext;
    void addNext();
    void addNext();
    await settle();
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
    write.resolve(NEXT);
    await settle();
    expect(router.replace).toHaveBeenCalledTimes(1);
  });
});
