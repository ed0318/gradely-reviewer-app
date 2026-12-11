import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { UpNextAttempt } from '@/db/repositories/attempts';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7): Home's Up next card and the
 * waiting-exams note. Pins the read on open, the change signal reaching them while Home is in front, the
 * count after Try again, and no set after unmount. Up next keeps re-reading on every focus after the move
 * (`always`, it depends on the clock); the pending count does not (`never`).
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/attempts', () => ({ findUpNextAttempt: vi.fn(), countChargingAttempts: vi.fn() }));
vi.mock('@/features/exams/actions', () => ({ retryPendingCharges: vi.fn() }));
const points = vi.hoisted(() => ({ applyServerBalance: (() => undefined) as (balance: number, sendable: number) => void }));
vi.mock('@/state/PointsProvider', () => ({ usePoints: () => points }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { findUpNextAttempt, countChargingAttempts } = await import('@/db/repositories/attempts');
const { retryPendingCharges } = await import('@/features/exams/actions');
const { announceExamsChanged } = await import('@/features/exams/examsChangeSignal');
const { useUpNext } = await import('@/features/account/hooks/useUpNext');
const { usePendingCharges } = await import('../hooks/usePendingCharges');

const READY: UpNextAttempt = { attemptId: 'a1', examId: 'e1', examName: 'Algebra', itemCount: 10, scheduledAt: null, status: 'ready' };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  points.applyServerBalance = vi.fn();
});

describe('useUpNext (baseline before the query layer)', () => {
  it('is null until read, then the attempt to offer', async () => {
    vi.mocked(findUpNextAttempt).mockResolvedValue(READY);
    const hook = renderHook(() => useUpNext());
    expect(hook.result).toBeNull();
    await settle();
    expect(findUpNextAttempt).toHaveBeenCalledTimes(1);
    expect(hook.result).toEqual(READY);
  });

  it('stays null on an empty phone', async () => {
    vi.mocked(findUpNextAttempt).mockResolvedValue(null);
    const hook = renderHook(() => useUpNext());
    await settle();
    expect(hook.result).toBeNull();
  });

  it('follows an exam started elsewhere through the change signal', async () => {
    vi.mocked(findUpNextAttempt).mockResolvedValue(READY);
    const hook = renderHook(() => useUpNext());
    await settle();
    vi.mocked(findUpNextAttempt).mockResolvedValue({ ...READY, status: 'in_progress' });
    announceExamsChanged();
    await settle();
    expect(hook.result).toMatchObject({ status: 'in_progress' });
  });

  it('keeps the card when a later read fails', async () => {
    vi.mocked(findUpNextAttempt).mockResolvedValueOnce(READY).mockRejectedValueOnce(new Error('disk'));
    const hook = renderHook(() => useUpNext());
    await settle();
    announceExamsChanged();
    await settle();
    expect(hook.result).toEqual(READY);
  });

  it('sets nothing when Home closes while the read is out', async () => {
    const pending = deferred<UpNextAttempt | null>();
    vi.mocked(findUpNextAttempt).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => useUpNext());
    hook.unmount();
    pending.resolve(READY);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('usePendingCharges (baseline before the query layer)', () => {
  it('counts the exams waiting for a charge once on open', async () => {
    vi.mocked(countChargingAttempts).mockResolvedValue(2);
    const hook = renderHook(() => usePendingCharges());
    await settle();
    expect(countChargingAttempts).toHaveBeenCalledTimes(1);
    expect(hook.result.count).toBe(2);
  });

  it('follows a charge settled in the background through the change signal', async () => {
    vi.mocked(countChargingAttempts).mockResolvedValue(2);
    const hook = renderHook(() => usePendingCharges());
    await settle();
    vi.mocked(countChargingAttempts).mockResolvedValue(0);
    announceExamsChanged();
    await settle();
    expect(hook.result.count).toBe(0);
  });

  it('Try again settles what it can, counts again, and says when the phone is still offline', async () => {
    vi.mocked(countChargingAttempts).mockResolvedValue(2);
    const hook = renderHook(() => usePendingCharges());
    await settle();
    vi.mocked(retryPendingCharges).mockResolvedValue([{ kind: 'offline' }] as Awaited<ReturnType<typeof retryPendingCharges>>);
    vi.mocked(countChargingAttempts).mockResolvedValue(1);
    await hook.result.retryNow();
    await settle();
    expect(retryPendingCharges).toHaveBeenCalledWith({ onBalance: points.applyServerBalance });
    expect(hook.result).toMatchObject({ count: 1, isRetrying: false, isStillOffline: true });
  });

  it('sets nothing when Home closes while the count is out', async () => {
    const pending = deferred<number>();
    vi.mocked(countChargingAttempts).mockReturnValueOnce(pending.promise);
    const hook = renderHook(() => usePendingCharges());
    hook.unmount();
    pending.resolve(3);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
