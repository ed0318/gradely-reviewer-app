import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** Try again on Home: the count is taken by hand only when every charge is still pending (nothing settled, so nothing announced). */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/attempts', () => ({ countChargingAttempts: vi.fn() }));
vi.mock('@/features/exams/actions', () => ({ retryPendingCharges: vi.fn() }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => ({ applyServerBalance: vi.fn() }) }));

const { renderHook, settle, cleanupHooks } = await import('@/testing/hookHarness');
const { countChargingAttempts } = await import('@/db/repositories/attempts');
const { retryPendingCharges } = await import('../actions');
const { usePendingCharges } = await import('../hooks/usePendingCharges');

type Outcomes = Awaited<ReturnType<typeof retryPendingCharges>>;

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.mocked(countChargingAttempts).mockResolvedValue(2);
});

describe('usePendingCharges Try again', () => {
  it('every outcome still pending: counts once more and shows the count', async () => {
    const hook = renderHook(() => usePendingCharges());
    await settle();
    vi.mocked(retryPendingCharges).mockResolvedValue([{ kind: 'offline' }] as Outcomes);
    vi.mocked(countChargingAttempts).mockResolvedValue(1);
    await hook.result.retryNow();
    await settle();
    expect(countChargingAttempts).toHaveBeenCalledTimes(2);
    expect(hook.result.count).toBe(1);
  });

  it('a charge settled: leaves the count to the exams signal, with no extra read here', async () => {
    const hook = renderHook(() => usePendingCharges());
    await settle();
    vi.mocked(retryPendingCharges).mockResolvedValue([{ kind: 'ready' }, { kind: 'offline' }] as Outcomes);
    await hook.result.retryNow();
    await settle();
    expect(countChargingAttempts).toHaveBeenCalledTimes(1);
  });
});
