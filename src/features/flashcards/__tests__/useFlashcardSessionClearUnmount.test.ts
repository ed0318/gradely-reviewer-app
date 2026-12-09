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
const { AccessibilityInfo, lastAlertButtons } = await import('@/testing/reactNativeStub');
const files = await import('@/features/study/studyFiles');
const { useFlashcardSession } = await import('../hooks/useFlashcardSession');

const QUESTIONS: TopicQuestion[] = [{ id: 'a', topicId: 'topic-1', question: 'Question a', point: 1, sortingOrder: 1, type: 'identification', answer: 'a' }];
const KNOWN: FlashcardState = { knownIds: new Set(['a']), prefs: { order: 'in_order', subset: 'all' } };

beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});
afterEach(() => cleanupHooks());

describe('clearing marks after leaving the screen', () => {
  it('sets no state and announces nothing when the clear finishes after unmount', async () => {
    const cleared = deferred<void>();
    vi.mocked(files.clearFlashcardMarks).mockReturnValueOnce(cleared.promise);
    const hook = renderHook(() => useFlashcardSession('topic-1', QUESTIONS, KNOWN));
    hook.result.askToClearMarks();
    lastAlertButtons().find((button) => button.text === 'Clear marks')?.onPress?.();
    hook.unmount();
    cleared.resolve();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(AccessibilityInfo.announceForAccessibility).not.toHaveBeenCalled();
  });
});
