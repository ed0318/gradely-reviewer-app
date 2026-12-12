import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PendingCharge } from '../chargeFlow';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));
vi.mock('@/features/points/queries', () => ({ readServerBalance: vi.fn(async () => ({ checkedAt: 0 })) }));
vi.mock('../actions', () => ({ runCharge: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { runCharge } = await import('../actions');
const { useChargeFlow } = await import('../hooks/useChargeFlow');

const PENDING: PendingCharge = { attemptId: 'attempt-1', chargeId: 'key-1', examName: 'Algebra', itemCount: 3 };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useChargeFlow.begin in flight', () => {
  it('ignores a second tap while the first retake is being saved, so only one attempt is saved and charged', async () => {
    const saved = deferred<PendingCharge>();
    vi.mocked(runCharge).mockResolvedValue({ kind: 'ready', attemptId: 'attempt-1', balanceUnits: 10 });
    const saveFirst = vi.fn(() => saved.promise);
    const saveSecond = vi.fn(async () => ({ ...PENDING, attemptId: 'attempt-2', chargeId: 'key-2' }));
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    const first = hook.result.begin(saveFirst);
    await hook.result.begin(saveSecond);
    saved.resolve(PENDING);
    await first;
    expect(saveFirst).toHaveBeenCalledTimes(1);
    expect(saveSecond).not.toHaveBeenCalled();
    expect(runCharge).toHaveBeenCalledTimes(1);
  });

  it('takes the next tap once the first has finished, also when it failed', async () => {
    const hook = renderHook(() => useChargeFlow(vi.fn()));
    await hook.result.begin(async () => {
      throw new Error('disk full');
    });
    await settle();
    const saveAgain = vi.fn(async () => null);
    await hook.result.begin(saveAgain);
    expect(saveAgain).toHaveBeenCalledTimes(1);
  });
});
