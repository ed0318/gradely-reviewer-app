import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingCharge } from '../chargeFlow';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
const applyServerBalance = vi.fn();
let heldBalance: number | null = -120;
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance, balanceUnits: heldBalance }) }));
vi.mock('../actions', () => ({ runCharge: vi.fn() }));
vi.mock('@/features/points/queries', () => ({ readServerBalance: vi.fn(async () => ({ checkedAt: 0 })) }));

const { renderHook, cleanupHooks, deferred, settle } = await import('@/testing/hookHarness');
const { OfflineError, RequestCancelledError } = await import('@/api/errors');
const { runCharge } = await import('../actions');
const { readServerBalance } = await import('@/features/points/queries');
const { useChargeFlow } = await import('../hooks/useChargeFlow');

const PENDING: PendingCharge = { attemptId: 'attempt-1', chargeId: 'key-1', examName: 'Algebra', itemCount: 3 };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  heldBalance = -120;
});

describe('starting an exam below zero (AC15)', () => {
  it('saves nothing, sends nothing and opens the below-zero sheet, with no internet needed', async () => {
    const savePending = vi.fn(async () => PENDING);
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(savePending);
    expect(savePending).not.toHaveBeenCalled();
    expect(runCharge).not.toHaveBeenCalled();
    expect(hook.result.state).toEqual({ kind: 'below_zero' });
    expect(hook.result.isBusy).toBe(false);
  });

  it('can be dismissed, and then starts normally once the balance is back at zero or above', async () => {
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    hook.result.dismiss();
    expect(hook.result.state).toEqual({ kind: 'idle' });
    heldBalance = 80;
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 77 });
    hook.rerender();
    await hook.result.begin(async () => PENDING);
    expect(runCharge).toHaveBeenCalledTimes(1);
  });

  it('does not block while the balance is unknown', async () => {
    heldBalance = null;
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 77 });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(runCharge).toHaveBeenCalledTimes(1);
  });
});

describe('the below-zero block against the server (W3)', () => {
  /** A server answer that reaches the app the way `readServerBalance` delivers it: through the callback. */
  const answerWith = (balanceUnits: number) =>
    vi.mocked(readServerBalance).mockImplementation(async (_signal, apply) => {
      apply(balanceUnits, 0);
      return { checkedAt: 1 };
    });

  it('online and recovered: updates the held balance and closes the sheet, so the next tap goes through', async () => {
    answerWith(40);
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    await settle();
    expect(applyServerBalance).toHaveBeenCalledWith(40, 0);
    expect(hook.result.state).toEqual({ kind: 'idle' });
    expect(runCharge).not.toHaveBeenCalled();
    heldBalance = 40;
    hook.rerender();
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 37 });
    await hook.result.begin(async () => PENDING);
    expect(runCharge).toHaveBeenCalledTimes(1);
  });

  it('a balance of exactly zero counts as recovered', async () => {
    answerWith(0);
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    await settle();
    expect(hook.result.state).toEqual({ kind: 'idle' });
  });

  it('online and still below zero: the held balance is updated and the sheet stays', async () => {
    answerWith(-8);
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    await settle();
    expect(applyServerBalance).toHaveBeenCalledWith(-8, 0);
    expect(hook.result.state).toEqual({ kind: 'below_zero' });
  });

  it('offline: the cached block stays, nothing is saved or sent', async () => {
    vi.mocked(readServerBalance).mockRejectedValue(new OfflineError());
    const savePending = vi.fn(async () => PENDING);
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(savePending);
    await settle();
    expect(applyServerBalance).not.toHaveBeenCalled();
    expect(hook.result.state).toEqual({ kind: 'below_zero' });
    expect(savePending).not.toHaveBeenCalled();
    expect(runCharge).not.toHaveBeenCalled();
  });

  it('leaving the screen mid-read aborts the read and ignores its late answer', async () => {
    const read = deferred<{ checkedAt: number }>();
    let readSignal: AbortSignal | undefined;
    let applyLate: ((balanceUnits: number, sendableUnits?: number) => void) | undefined;
    vi.mocked(readServerBalance).mockImplementation((signal, apply) => {
      readSignal = signal;
      applyLate = apply;
      return read.promise;
    });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(readSignal?.aborted).toBe(false);
    hook.unmount();
    expect(readSignal?.aborted).toBe(true);
    applyLate?.(40, 0);
    read.resolve({ checkedAt: 1 });
    await settle();
    expect(applyServerBalance).not.toHaveBeenCalled();
    expect(hook.setsAfterUnmount).toBe(0);
  });

  it('a read that is cancelled leaves the sheet as it was', async () => {
    vi.mocked(readServerBalance).mockRejectedValue(new RequestCancelledError());
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    await settle();
    expect(hook.result.state).toEqual({ kind: 'below_zero' });
  });

  it('an answer that arrives after the sheet was dismissed changes nothing on screen', async () => {
    const read = deferred<{ checkedAt: number }>();
    vi.mocked(readServerBalance).mockImplementation((_signal, apply) => {
      apply(40, 0);
      return read.promise;
    });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    hook.result.dismiss();
    read.resolve({ checkedAt: 1 });
    await settle();
    expect(hook.result.state).toEqual({ kind: 'idle' });
  });
});

describe('a 402 insufficient_points from the server', () => {
  it('opens the sheet and reads the balance again, so a refund the phone has not heard of shows', async () => {
    heldBalance = 2;
    vi.mocked(runCharge).mockResolvedValue({ kind: 'insufficient_points', itemCount: 30 });
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => PENDING);
    expect(hook.result.state).toEqual({ kind: 'insufficient', itemCount: 30, neededUnits: 30 });
    expect(readServerBalance).toHaveBeenCalledWith(expect.anything(), applyServerBalance);
  });
});
