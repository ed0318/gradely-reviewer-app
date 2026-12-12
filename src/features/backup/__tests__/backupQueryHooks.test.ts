import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoBackupSetting } from '@/db/records';
import type { BackupFile } from '../backupFiles';
import type { CloudStatus } from '../cloudStatus';

/**
 * The Backup screen's three reads on the query layer (docs/specs/reviewer-query-layer.md, B4): the keys, one read
 * on open (G8: the old mount-plus-focus pair is one), the `always` rule of the cloud card and the file list,
 * stale marks held while the screen is behind, a save that updates in place, and unmount.
 */

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/backupSettings', () => ({ DEFAULT_BACKUP_SETTING: { isEnabled: true, frequency: 'weekly', lastRunAt: null }, getBackupSetting: vi.fn() }));
vi.mock('../backupFiles', () => ({ listBackups: vi.fn(), discardIncoming: vi.fn() }));
vi.mock('../cloudStatus', () => ({ readCloudStatus: vi.fn(), readIsCloudOn: vi.fn(async () => true) }));
vi.mock('../actions', () => ({ saveAutoBackupSetting: vi.fn(async () => true) }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { getBackupSetting } = await import('@/db/repositories/backupSettings');
const { listBackups, discardIncoming } = await import('../backupFiles');
const { readCloudStatus } = await import('../cloudStatus');
const { saveAutoBackupSetting } = await import('../actions');
const { announceBackupsChanged } = await import('../backupChangeSignal');
const { invalidateQueries } = await import('@/lib/query');
const { BACKUP_FILES_KEY, BACKUP_SETTING_KEY, CLOUD_STATUS_KEY } = await import('../queries');
const { useBackupSetting } = await import('../hooks/useBackupSetting');
const { useCloudStatus } = await import('../hooks/useCloudStatus');
const { useBackupFiles } = await import('../hooks/useBackupFiles');

const WEEKLY: AutoBackupSetting = { isEnabled: true, frequency: 'weekly', lastRunAt: null };
const CONNECTED: CloudStatus = { email: 'student@example.com', lastUploadAt: 1_000, waiting: 0, isUnavailable: false };
const MINE: BackupFile = { name: 'mine.grb', uri: 'file:///documents/backups/mine.grb', size: 2048, createdAt: '2026-12-07T10:05:09.000Z', isMine: true };

const readSetting = vi.mocked(getBackupSetting);
const readCloud = vi.mocked(readCloudStatus);
const readFiles = vi.mocked(listBackups);

/** The cloud card and the files list share a folder listing only within one turn of the event loop; a test starts in a new one. */
const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

afterEach(() => cleanupHooks());
beforeEach(async () => {
  await nextTurn();
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
  readSetting.mockResolvedValue(WEEKLY);
  readCloud.mockResolvedValue(CONNECTED);
  readFiles.mockResolvedValue([MINE]);
});

it('the keys sit under the spec roots, which the backups signal marks stale', () => {
  expect(BACKUP_SETTING_KEY).toEqual(['settings', 'backup']);
  expect(CLOUD_STATUS_KEY).toEqual(['backup', 'cloud']);
  expect(BACKUP_FILES_KEY).toEqual(['backup', 'files']);
});

describe('useBackupSetting (`never`)', () => {
  it('reads once on open, and is the default until then', async () => {
    const hook = renderHook(() => useBackupSetting());
    expect(hook.result).toMatchObject({ isLoaded: false, setting: { frequency: 'weekly' } });
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(1);
    expect(hook.result.isLoaded).toBe(true);
  });

  it('coming back to the front with nothing marked stale reads nothing', async () => {
    const hook = renderHook(() => useBackupSetting());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(1);
  });

  it('a backup marks it stale while the screen is behind: no read until it is in front, then one (the last-run time)', async () => {
    const hook = renderHook(() => useBackupSetting());
    await settle();
    hook.blur();
    readSetting.mockResolvedValue({ ...WEEKLY, lastRunAt: 5 });
    announceBackupsChanged();
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(2);
    expect(hook.result.setting.lastRunAt).toBe(5);
  });

  it('a save shows at once with no read, and is written', async () => {
    const hook = renderHook(() => useBackupSetting());
    await settle();
    hook.result.save({ frequency: 'daily' });
    expect(hook.result.setting.frequency).toBe('daily');
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(1);
    expect(saveAutoBackupSetting).toHaveBeenCalledWith({ frequency: 'daily' });
  });

  it('a save tapped before the first answer is read afterwards, once', async () => {
    const first = deferred<AutoBackupSetting>();
    readSetting.mockReturnValueOnce(first.promise).mockResolvedValue({ ...WEEKLY, isEnabled: false });
    const hook = renderHook(() => useBackupSetting());
    hook.result.save({ isEnabled: false });
    first.resolve({ ...WEEKLY, isEnabled: false });
    await settle();
    expect(hook.result.setting.isEnabled).toBe(false);
    expect(readSetting).toHaveBeenCalledTimes(2);
  });

  it('a save that fails is read back, once', async () => {
    vi.mocked(saveAutoBackupSetting).mockRejectedValueOnce(new Error('locked'));
    const hook = renderHook(() => useBackupSetting());
    await settle();
    hook.result.save({ frequency: 'daily' });
    await settle();
    expect(readSetting).toHaveBeenCalledTimes(2);
    expect(hook.result.setting.frequency).toBe('weekly');
  });

  it('sets nothing when the screen closes while the read is out', async () => {
    const pending = deferred<AutoBackupSetting>();
    readSetting.mockReturnValue(pending.promise);
    const hook = renderHook(() => useBackupSetting());
    hook.unmount();
    pending.resolve(WEEKLY);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useCloudStatus (`always`)', () => {
  it('reads once on open (G8)', async () => {
    renderHook(() => useCloudStatus());
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(1);
  });

  it('reads once more each time the screen comes back to the front', async () => {
    const hook = renderHook(() => useCloudStatus());
    await settle();
    hook.blur();
    hook.focus();
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(2);
  });

  it('a change marked while the screen is behind is one read on return, not two', async () => {
    const hook = renderHook(() => useCloudStatus());
    await settle();
    hook.blur();
    announceBackupsChanged();
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(2);
  });

  it('a change while the screen is in front reads at once, and an unrelated root does not', async () => {
    renderHook(() => useCloudStatus());
    await settle();
    invalidateQueries('study');
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(1);
    announceBackupsChanged();
    await settle();
    expect(readCloud).toHaveBeenCalledTimes(2);
  });

  it('a failed first read shows the card as not connected; a failed later one keeps the status', async () => {
    readCloud.mockRejectedValueOnce(new Error('drive'));
    const hook = renderHook(() => useCloudStatus());
    await settle();
    expect(hook.result).toEqual({ isLoaded: true, status: null });
    announceBackupsChanged();
    await settle();
    expect(hook.result).toEqual({ isLoaded: true, status: CONNECTED });
    readCloud.mockRejectedValueOnce(new Error('drive'));
    announceBackupsChanged();
    await settle();
    expect(hook.result.status).toEqual(CONNECTED);
  });

  it('sets nothing when the screen closes while the read is out', async () => {
    const pending = deferred<CloudStatus | null>();
    readCloud.mockReturnValue(pending.promise);
    const hook = renderHook(() => useCloudStatus());
    hook.unmount();
    pending.resolve(CONNECTED);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useBackupFiles (`always`)', () => {
  it('reads once on open (G8), and clears any downloaded file', async () => {
    const hook = renderHook(() => useBackupFiles());
    await settle();
    expect(readFiles).toHaveBeenCalledTimes(1);
    expect(hook.result).toMatchObject({ files: [MINE], hasReadError: false });
    expect(discardIncoming).toHaveBeenCalledTimes(1);
  });

  it('reads once more and clears the downloaded file each time the screen comes back to the front', async () => {
    const hook = renderHook(() => useBackupFiles());
    await settle();
    await nextTurn();
    hook.blur();
    hook.focus();
    await settle();
    expect(readFiles).toHaveBeenCalledTimes(2);
    expect(discardIncoming).toHaveBeenCalledTimes(2);
  });

  it('a backup, an upload or a delete marked while the screen is behind is one read on return', async () => {
    const hook = renderHook(() => useBackupFiles());
    await settle();
    hook.blur();
    announceBackupsChanged();
    readFiles.mockResolvedValue([]);
    await settle();
    expect(readFiles).toHaveBeenCalledTimes(1);
    hook.focus();
    await settle();
    expect(readFiles).toHaveBeenCalledTimes(2);
    expect(hook.result.files).toEqual([]);
  });

  it('a newer read is never replaced by a slower, older one', async () => {
    const older = deferred<BackupFile[]>();
    const newer = deferred<BackupFile[]>();
    readFiles.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    const hook = renderHook(() => useBackupFiles());
    await nextTurn();
    hook.result.refresh();
    newer.resolve([MINE]);
    await settle();
    older.resolve([]);
    await settle();
    expect(hook.result.files).toEqual([MINE]);
  });

  it('a failed read says so and keeps the list it had', async () => {
    const hook = renderHook(() => useBackupFiles());
    await settle();
    await nextTurn();
    readFiles.mockRejectedValueOnce(new Error('disk'));
    hook.result.refresh();
    await settle();
    expect(hook.result).toMatchObject({ files: [MINE], hasReadError: true });
    await nextTurn();
    hook.result.refresh();
    await settle();
    expect(hook.result.hasReadError).toBe(false);
  });

  it('sets nothing when the screen closes while the read is out', async () => {
    const pending = deferred<BackupFile[]>();
    readFiles.mockReturnValue(pending.promise);
    const hook = renderHook(() => useBackupFiles());
    hook.unmount();
    pending.resolve([MINE]);
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});
