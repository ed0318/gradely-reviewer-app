import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { buildMultipleQuestion } from '@/db/testing/fixtures';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/features/questions/actions', () => ({ addBlankQuestion: vi.fn() }));

const { router } = await import('@/testing/expoRouterStub');
const { renderHook, cleanupHooks, deferred, settle } = await import('@/testing/hookHarness');
const { addBlankQuestion } = await import('@/features/questions/actions');
const { useAddQuestion } = await import('../hooks/useAddQuestion');

const NEW_QUESTION = buildMultipleQuestion({ id: 'new-question', topicId: 'topic-1', question: '' });
const draw = () => {
  const onAdded = vi.fn();
  return { onAdded, hook: renderHook(() => useAddQuestion('topic-1', onAdded)) };
};

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => {
  cleanupHooks();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

describe('Add question at the limit (AC25)', () => {
  it('opens the new question and shows no notice while there is room', async () => {
    vi.mocked(addBlankQuestion).mockResolvedValue(NEW_QUESTION);
    const { hook, onAdded } = draw();
    await hook.result.addQuestion();
    expect(onAdded).toHaveBeenCalledTimes(1);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/question/[id]', params: { id: 'new-question' } });
    expect(hook.result.isFullNoticeOpen).toBe(false);
  });

  it('adds one for two quick taps at 99, because the second tap is ignored while the first is out', async () => {
    const write = deferred<typeof NEW_QUESTION | null>();
    vi.mocked(addBlankQuestion).mockReturnValue(write.promise);
    const { hook } = draw();
    const addQuestion = hook.result.addQuestion;
    void addQuestion();
    void addQuestion();
    expect(addBlankQuestion).toHaveBeenCalledTimes(1);
    expect(hook.result.isAdding).toBe(true);
    write.resolve(NEW_QUESTION);
    await settle();
    expect(router.push).toHaveBeenCalledTimes(1);
  });

  it('opens no blank question at 100: it shows the full notice until it is closed, and a later tap tries again', async () => {
    vi.mocked(addBlankQuestion).mockResolvedValue(null);
    const { hook, onAdded } = draw();
    await hook.result.addQuestion();
    expect(hook.result.isFullNoticeOpen).toBe(true);
    expect(hook.result.isAdding).toBe(false);
    expect(onAdded).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
    hook.result.closeFullNotice();
    expect(hook.result.isFullNoticeOpen).toBe(false);
    vi.mocked(addBlankQuestion).mockResolvedValue(NEW_QUESTION);
    await hook.result.addQuestion();
    expect(router.push).toHaveBeenCalledTimes(1);
  });
});
