import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingCharge } from '../chargeFlow';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('@/features/points/queries', () => ({ readServerBalance: vi.fn(async () => ({ checkedAt: 0 })) }));
vi.mock('../actions', () => ({ runCharge: vi.fn() }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { runCharge } = await import('../actions');
const { useChargeFlow } = await import('../hooks/useChargeFlow');

const PENDING: PendingCharge = { attemptId: 'attempt-1', chargeId: 'key-1', examName: 'Algebra', itemCount: 3 };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useChargeFlow.begin with a retake', () => {
  it('settles a saved retake and opens it when it is ready', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 10 });
    const onReady = vi.fn();
    const hook = renderHook(() => useChargeFlow(onReady));
    await hook.result.begin(async () => PENDING);
    expect(runCharge).toHaveBeenCalledWith(PENDING, expect.anything());
    expect(onReady).toHaveBeenCalledWith('attempt-1');
  });

  it('shows the still-waiting failure, and charges nothing, when the other retake is waiting', async () => {
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => ({ kind: 'other_retake_waiting' }));
    await settle();
    expect(runCharge).not.toHaveBeenCalled();
    expect(hook.result.state).toMatchObject({
      kind: 'failed',
      title: 'Another retake is still waiting',
      message: 'Another retake of this exam is saved and waiting for the internet. Go online and let it finish, then try again. Nothing new was charged.',
    });
    expect(hook.result.isBusy).toBe(false);
  });

  it('keeps the nothing-to-retake failure for a null result', async () => {
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => null);
    await settle();
    expect(runCharge).not.toHaveBeenCalled();
    expect(hook.result.state).toMatchObject({ kind: 'failed', title: 'Nothing to retake' });
  });
});

describe('useChargeFlow outcomes that settle without a charge of their own', () => {
  it('treats an exam another run already made as ready', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'settled', attemptId: 'attempt-1' });
    const onReady = vi.fn();
    const hook = renderHook(() => useChargeFlow(onReady));
    await hook.result.begin(async () => PENDING);
    expect(onReady).toHaveBeenCalledWith('attempt-1');
    expect(hook.result.state).toEqual({ kind: 'idle' });
  });

  it('says an exam that is gone was removed, with nothing charged, when no request ever went out', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'gone', mayHaveCharged: false });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(hook.result.state).toMatchObject({ kind: 'failed', title: 'This exam is no longer saved', message: 'It was removed from this phone. Nothing was charged.' });
  });

  it('never says "nothing was charged" for an exam that is gone after a request may have gone out', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'gone', mayHaveCharged: true });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(hook.result.state).toEqual({
      kind: 'failed',
      title: 'This exam is no longer saved',
      message: 'It was removed from this phone. We could not confirm whether it was charged. Check your points history before you make it again.',
    });
  });

  it('never says "nothing was charged" for an unconfirmed charge', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'unconfirmed', itemCount: 3 });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(hook.result.state).toEqual({ kind: 'failed', title: 'Charge not confirmed', message: "We could not confirm this exam's charge. Check your points history before you make it again." });
  });

  it('says a deleted topic charged nothing', async () => {
    vi.mocked(runCharge).mockResolvedValue({ kind: 'topic_gone' });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(hook.result.state).toMatchObject({ kind: 'failed', title: 'The topic was deleted', message: 'Nothing was charged. Make the exam again from another topic.' });
  });
});
