import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CloudStatus } from '../cloudStatus';

/**
 * Baseline for the query-layer move (docs/specs/reviewer-query-layer.md, T7): the Backup screen's cloud card.
 * Pins the change signal reaching it, a failed read keeping what was known, the newest read winning, and no
 * set after unmount. `['backup','cloud']` keeps re-reading on every focus after the move (`always`).
 * Today one open reads twice (an effect and a focus effect both run `read`); the move brings that to one,
 * so the open count is not pinned here.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../cloudStatus', () => ({ readCloudStatus: vi.fn(), readIsCloudOn: vi.fn(async () => true) }));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('../backupFiles', () => ({ listBackups: vi.fn(), discardIncoming: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { readCloudStatus } = await import('../cloudStatus');
const { announceBackupsChanged } = await import('../backupChangeSignal');
const { useCloudStatus } = await import('../hooks/useCloudStatus');

const read = vi.mocked(readCloudStatus);
const CONNECTED: CloudStatus = { email: 'student@example.com', lastUploadAt: 1_000, waiting: 0, isUnavailable: false };

afterEach(() => cleanupHooks());
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('useCloudStatus (baseline before the query layer)', () => {
  it('is not loaded until read, then shows the status', async () => {
    read.mockResolvedValue(CONNECTED);
    const hook = renderHook(() => useCloudStatus());
    expect(hook.result).toEqual({ isLoaded: false, status: null });
    await settle();
    expect(hook.result).toEqual({ isLoaded: true, status: CONNECTED });
  });

  it('shows the card as not connected when the cloud is off', async () => {
    read.mockResolvedValue(null);
    const hook = renderHook(() => useCloudStatus());
    await settle();
    expect(hook.result).toEqual({ isLoaded: true, status: null });
  });

  it('follows a backup or a Drive change through the change signal', async () => {
    read.mockResolvedValue(CONNECTED);
    const hook = renderHook(() => useCloudStatus());
    await settle();
    const before = read.mock.calls.length;
    read.mockResolvedValue({ ...CONNECTED, waiting: 2 });
    announceBackupsChanged();
    await settle();
    expect(read.mock.calls.length).toBe(before + 1);
    expect(hook.result.status).toMatchObject({ waiting: 2 });
  });

  it('keeps what was known when a later read fails', async () => {
    read.mockResolvedValue(CONNECTED);
    const hook = renderHook(() => useCloudStatus());
    await settle();
    read.mockRejectedValue(new Error('drive'));
    announceBackupsChanged();
    await settle();
    expect(hook.result).toEqual({ isLoaded: true, status: CONNECTED });
  });

  it('a slow older read never replaces a newer one', async () => {
    const slow = deferred<CloudStatus | null>();
    read.mockReturnValue(slow.promise);
    const hook = renderHook(() => useCloudStatus());
    read.mockResolvedValue({ ...CONNECTED, waiting: 5 });
    announceBackupsChanged();
    await settle();
    slow.resolve(CONNECTED);
    await settle();
    expect(hook.result.status).toMatchObject({ waiting: 5 });
  });

  it('sets nothing when the screen closes while a read is out', async () => {
    const pending = deferred<CloudStatus | null>();
    read.mockReturnValue(pending.promise);
    const hook = renderHook(() => useCloudStatus());
    hook.unmount();
    pending.resolve(CONNECTED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
