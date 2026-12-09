import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MostMissedQuestion } from '../weakSpots';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('@/features/exams/actions', () => ({ runCharge: vi.fn(), savePendingRetake: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { router } = await import('@/testing/expoRouterStub');
const { runCharge, savePendingRetake } = await import('@/features/exams/actions');
const { useWeakSpotRetake } = await import('../hooks/useWeakSpotRetake');

const QUESTION: MostMissedQuestion = {
  key: 'k1',
  questionText: 'Q',
  type: 'identification',
  topicTitle: 'Algebra',
  examName: 'Quiz 2',
  examId: 'exam-2',
  missedCount: 2,
  seenCount: 3,
  lastMissedAt: 5,
  retake: { sourceAttemptId: 'attempt-9', itemCount: 4, costUnits: 4 },
};
const PENDING = { attemptId: 'retake-1', chargeId: 'key-1', examName: 'Quiz 2', itemCount: 4 };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useWeakSpotRetake', () => {
  it('saves a missed-mode retake of the card\'s attempt, charges it and opens the new attempt', async () => {
    vi.mocked(savePendingRetake).mockResolvedValue(PENDING);
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'retake-1', balanceUnits: 20 });
    const hook = renderHook(() => useWeakSpotRetake());
    hook.result.retake(QUESTION);
    await settle();
    expect(savePendingRetake).toHaveBeenCalledWith({ sourceAttemptId: 'attempt-9', mode: 'missed' });
    expect(runCharge).toHaveBeenCalledWith(PENDING, expect.anything());
    expect(router.push).toHaveBeenCalledWith({ pathname: '/exam/[id]/take', params: { id: 'retake-1' } });
    expect(hook.result.busyKey).toBeNull();
  });

  it('marks the tapped exam busy by its source attempt while the charge runs, and every button busy', async () => {
    const held = deferred<{ kind: 'ready'; attemptId: string; balanceUnits: number }>();
    vi.mocked(savePendingRetake).mockResolvedValue(PENDING);
    vi.mocked(runCharge).mockReturnValue(held.promise);
    const hook = renderHook(() => useWeakSpotRetake());
    hook.result.retake(QUESTION);
    await settle();
    expect(hook.result).toMatchObject({ busyKey: 'attempt-9', isRetakeBusy: true });

    held.resolve({ kind: 'ready', attemptId: 'retake-1', balanceUnits: 20 });
    await settle();
    expect(hook.result).toMatchObject({ busyKey: null, isRetakeBusy: false });
  });

  it('shows the not-enough-points flow, and opens nothing, when the server says so', async () => {
    vi.mocked(savePendingRetake).mockResolvedValue(PENDING);
    vi.mocked(runCharge).mockResolvedValue({ kind: 'insufficient_points', itemCount: PENDING.itemCount } as never);
    const hook = renderHook(() => useWeakSpotRetake());
    hook.result.retake(QUESTION);
    await settle();
    expect(hook.result.flow.state).toMatchObject({ kind: 'insufficient', itemCount: 4, neededUnits: 4 });
    expect(router.push).not.toHaveBeenCalled();
    expect(hook.result.busyKey).toBeNull();
  });

  it('shows the offline sheet state and keeps the attempt waiting when there is no answer', async () => {
    vi.mocked(savePendingRetake).mockResolvedValue(PENDING);
    vi.mocked(runCharge).mockResolvedValue({ kind: 'offline', itemCount: PENDING.itemCount } as never);
    const hook = renderHook(() => useWeakSpotRetake());
    hook.result.retake(QUESTION);
    await settle();
    expect(hook.result.flow.state).toMatchObject({ kind: 'offline', pending: PENDING, reason: 'offline' });
  });

  it('sets nothing after unmount', async () => {
    const held = deferred<typeof PENDING>();
    vi.mocked(savePendingRetake).mockReturnValue(held.promise);
    const hook = renderHook(() => useWeakSpotRetake());
    hook.result.retake(QUESTION);
    hook.unmount();
    held.resolve(PENDING);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
    expect(runCharge).not.toHaveBeenCalled();
  });
});
