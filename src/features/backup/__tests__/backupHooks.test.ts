import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AutoBackupSetting } from '@/db/records';
import type { BackupFile } from '../backupFiles';

vi.mock('react', async (importOriginal) => ({ ...(await importOriginal<typeof import('react')>()), ...(await import('@/testing/hookHarness')).harnessHooks }));
vi.mock('react-native', () => import('@/testing/reactNativeStub'));
vi.mock('expo-router', () => import('@/testing/expoRouterStub'));
vi.mock('../cloudStatus', () => ({ readCloudStatus: vi.fn(), readIsCloudOn: vi.fn(async () => true) }));
vi.mock('../cloudPlatform', () => ({ IS_IPHONE: false, CLOUD_NAME: 'Google Drive', SHOWS_CLOUD_CARD: true }));
vi.mock('../backupFiles', () => ({ listBackups: vi.fn(), deleteBackup: vi.fn(), isBackupOnPhone: vi.fn(), discardIncoming: vi.fn(), importBackupFile: vi.fn(), shareBackup: vi.fn() }));
vi.mock('../actions', () => ({
  explainBackupError: (error: unknown) => (error instanceof Error ? `explained: ${error.message}` : 'explained'),
  backUpNow: vi.fn(),
  restoreBackupFile: vi.fn(),
  saveAutoBackupSetting: vi.fn(),
  connectDrive: vi.fn(),
  disconnectDrive: vi.fn(),
  fetchLatestFromCloud: vi.fn(),
  syncToCloud: vi.fn(),
  turnOnICloud: vi.fn(),
  turnOffICloud: vi.fn(),
}));
const account = vi.hoisted(() => ({ applyProfile: (() => undefined) as (profile: unknown) => void }));
vi.mock('@/state/AccountProvider', () => ({ useAccount: () => account }));
vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('@/db/repositories/backupSettings', () => ({ DEFAULT_BACKUP_SETTING: { isEnabled: true, frequency: 'weekly', lastRunAt: null }, getBackupSetting: vi.fn() }));

const { renderHook, settle, deferred, cleanupHooks } = await import('@/testing/hookHarness');
const { Alert, AccessibilityInfo, lastAlertButtons } = await import('@/testing/reactNativeStub');
const files = await import('../backupFiles');
const actions = await import('../actions');
const { getBackupSetting } = await import('@/db/repositories/backupSettings');
const { BackupCancelled } = await import('../backupErrors');
const { announceBackupsChanged } = await import('../backupChangeSignal');
const { useBackupBusy } = await import('../hooks/useBackupBusy');
const { useBackupRun } = await import('../hooks/useBackupRun');
const { useRestoreFlow } = await import('../hooks/useRestoreFlow');
const { useCloudActions } = await import('../hooks/useCloudActions');
const { useBackupSetting } = await import('../hooks/useBackupSetting');
const { useBackupFiles } = await import('../hooks/useBackupFiles');
const { useBackupFileActions } = await import('../hooks/useBackupFileActions');

const MINE: BackupFile = { name: 'reviewer-2026-12-07-10-05-09.grb', uri: 'file:///documents/backups/mine.grb', size: 2048, createdAt: '2026-12-07T10:05:09.000Z', isMine: true };
const BENS: BackupFile = { name: 'reviewer-ben.grb', uri: 'file:///cache/restoring/ben.grb', size: 1024, createdAt: '2026-12-06T08:00:00.000Z', isMine: false };
const announced = () => AccessibilityInfo.announceForAccessibility.mock.calls.map(([message]) => message);

afterEach(() => cleanupHooks());
/** The cloud card and the files list share a folder listing only within one turn of the event loop; a test starts in a new one. */
const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

beforeEach(async () => {
  await nextTurn();
  vi.clearAllMocks();
  account.applyProfile = vi.fn();
});

describe('useBackupBusy', () => {
  it('is busy while the work runs, and runs one job at a time', async () => {
    const work = deferred<void>();
    const hook = renderHook(() => useBackupBusy());
    const second = vi.fn(async () => undefined);
    void hook.result.run('backup', () => work.promise);
    void hook.result.run('restore', second);
    expect(hook.result.busy).toBe('backup');
    expect(second).not.toHaveBeenCalled();
    work.resolve();
    await settle();
    expect(hook.result.busy).toBeNull();
  });

  it('tells a failure as a "Backup" alert and frees the screen again', async () => {
    const hook = renderHook(() => useBackupBusy());
    await hook.result.run('drive', async () => {
      throw new Error('no key');
    });
    expect(Alert.alert).toHaveBeenCalledWith('Backup', 'explained: no key');
    expect(hook.result.busy).toBeNull();
  });

  it('sets nothing when the screen closes while a job runs', async () => {
    const work = deferred<void>();
    const hook = renderHook(() => useBackupBusy());
    void hook.result.run('backup', () => work.promise);
    hook.unmount();
    work.resolve();
    await settle();
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useBackupRun', () => {
  function mountRun() {
    return renderHook(() => {
      const busy = useBackupBusy();
      return useBackupRun(busy);
    });
  }

  it('writes one file on a double tap on Back up now (AC8)', async () => {
    const written = deferred<never>();
    vi.mocked(actions.backUpNow).mockReturnValue(written.promise);
    const hook = mountRun();
    const start = hook.result.start;
    start();
    start();
    await settle();
    expect(actions.backUpNow).toHaveBeenCalledTimes(1);
    expect(hook.result.isBackingUp).toBe(true);
  });

  it('shows progress in whole percent while it runs', async () => {
    vi.mocked(actions.backUpNow).mockImplementation((onProgress) => {
      onProgress?.(0.426);
      return new Promise(() => undefined);
    });
    const hook = mountRun();
    hook.result.start();
    await settle();
    expect(hook.result.percent).toBe(42);
  });

  it('Cancel aborts it, keeps nothing, says nothing on screen but tells the screen reader (AC5)', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(actions.backUpNow).mockImplementation(
      (_onProgress, given) =>
        new Promise((_resolve, reject) => {
          signal = given;
          given?.addEventListener('abort', () => reject(new BackupCancelled()));
        }),
    );
    const hook = mountRun();
    hook.result.start();
    await settle();
    hook.result.cancel();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(announced()).toContain('Backup cancelled. Nothing was saved.');
    expect(hook.result.isBackingUp).toBe(false);
    expect(hook.result.percent).toBeNull();
  });

  it('shows the backed-up alert when it lands on the phone (AC4)', async () => {
    vi.mocked(actions.backUpNow).mockResolvedValue({ file: { ...MINE }, where: 'phone', why: 'not-connected' } as never);
    const hook = mountRun();
    hook.result.start();
    await settle();
    expect(Alert.alert).toHaveBeenCalledTimes(1);
    expect(hook.result.isBackingUp).toBe(false);
  });

  it('aborts the backup when the screen closes, and sets nothing after', async () => {
    let signal: AbortSignal | undefined;
    vi.mocked(actions.backUpNow).mockImplementation(
      (_onProgress, given) =>
        new Promise((_resolve, reject) => {
          signal = given;
          given?.addEventListener('abort', () => reject(new BackupCancelled()));
        }),
    );
    const hook = mountRun();
    hook.result.start();
    await settle();
    hook.unmount();
    await settle();
    expect(signal?.aborted).toBe(true);
    expect(hook.setsAfterUnmount).toBe(0);
  });
});

describe('useRestoreFlow', () => {
  function mountRestore(knownFiles: BackupFile[] = []) {
    const confirmDelete = vi.fn();
    const hook = renderHook(() => {
      const busy = useBackupBusy();
      return { busy: busy.busy, flow: useRestoreFlow(busy, confirmDelete, knownFiles) };
    });
    return { hook, confirmDelete };
  }

  it('asks for the typed word RESTORE, and says it replaces, not merges, and points stay (AC9, AC10)', () => {
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.requestRestore(MINE);
    const request = confirmDelete.mock.calls[0][0];
    expect(request).toMatchObject({ title: 'Restore this backup?', confirmWord: 'RESTORE', confirmLabel: 'Restore' });
    expect(request.warning).toContain('replaced, not merged');
    expect(request.cascadeItems[0].detail).toContain('Your points are not changed.');
  });

  it('restores after the confirm, applies the restored profile, and says so', async () => {
    vi.mocked(actions.restoreBackupFile).mockResolvedValue({ kind: 'restored', profile: { firstName: 'Ana' } } as never);
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.requestRestore(MINE);
    confirmDelete.mock.calls[0][0].onConfirm();
    expect(hook.result.busy).toBe('restore');
    await settle();
    expect(account.applyProfile).toHaveBeenCalledWith({ firstName: 'Ana' });
    expect(Alert.alert).toHaveBeenCalledWith('Restored', 'Your topics and exams have been restored from the backup.');
    expect(files.discardIncoming).toHaveBeenCalledWith(MINE.uri);
    expect(hook.result.busy).toBeNull();
  });

  it('shows the refusal (a pending exam charge) and changes nothing (AC13)', async () => {
    vi.mocked(actions.restoreBackupFile).mockResolvedValue({ kind: 'refused', message: 'An exam is still being charged.' } as never);
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.requestRestore(MINE);
    confirmDelete.mock.calls[0][0].onConfirm();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith('Restore', 'An exam is still being charged.');
    expect(account.applyProfile).not.toHaveBeenCalled();
  });

  it('clears a downloaded file even when the restore throws', async () => {
    vi.mocked(actions.restoreBackupFile).mockRejectedValue(new Error('bad row'));
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.requestRestore(BENS);
    confirmDelete.mock.calls[0][0].onConfirm();
    await settle();
    expect(files.discardIncoming).toHaveBeenCalledWith(BENS.uri);
    expect(Alert.alert).toHaveBeenCalledWith('Backup', 'explained: bad row');
  });

  it("refuses another account's picked file and deletes it (AC14)", () => {
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.restoreIncoming(BENS);
    expect(confirmDelete).not.toHaveBeenCalled();
    expect(files.deleteBackup).toHaveBeenCalledWith(BENS.uri);
    expect(Alert.alert).toHaveBeenCalledWith('Another account', expect.stringContaining('different Gradely Reviewer account'));
  });

  it("keeps another account's file that was already on the phone's list (a hand-over file)", () => {
    const { hook } = mountRestore([BENS]);
    hook.result.flow.restoreIncoming(BENS);
    expect(files.deleteBackup).not.toHaveBeenCalled();
    expect(files.discardIncoming).toHaveBeenCalledWith(BENS.uri);
  });

  it('Restore file: picks, then asks for RESTORE on your own file; a cancelled picker does nothing', async () => {
    vi.mocked(files.importBackupFile).mockResolvedValueOnce(MINE).mockResolvedValueOnce(null);
    const { hook, confirmDelete } = mountRestore();
    hook.result.flow.pickAndRestore();
    await settle();
    expect(confirmDelete).toHaveBeenCalledTimes(1);
    hook.result.flow.pickAndRestore();
    await settle();
    expect(confirmDelete).toHaveBeenCalledTimes(1);
    expect(Alert.alert).not.toHaveBeenCalled();
  });
});

describe('useCloudActions (Android, Google Drive)', () => {
  function mountCloud() {
    const restoreIncoming = vi.fn();
    const hook = renderHook(() => useCloudActions(useBackupBusy(), restoreIncoming));
    return { hook, restoreIncoming };
  }

  it('announces a connection only when the person finished connecting (AC34)', async () => {
    vi.mocked(actions.connectDrive).mockResolvedValueOnce(null).mockResolvedValueOnce('ana@gmail.com');
    const { hook } = mountCloud();
    hook.result.connect();
    await settle();
    expect(announced()).not.toContain('Google Drive connected.');
    hook.result.connect();
    await settle();
    expect(announced()).toContain('Google Drive connected.');
  });

  it('says there are no backups yet when Drive is empty, and restores the newest otherwise (AC24)', async () => {
    vi.mocked(actions.fetchLatestFromCloud).mockResolvedValueOnce(null).mockResolvedValueOnce(MINE);
    const { hook, restoreIncoming } = mountCloud();
    hook.result.restoreLatest();
    await settle();
    expect(Alert.alert).toHaveBeenCalledWith('Google Drive', 'There are no Gradely Reviewer backups in your Google Drive yet.');
    hook.result.restoreLatest();
    await settle();
    expect(restoreIncoming).toHaveBeenCalledWith(MINE);
  });

  it('asks before disconnecting, and Cancel changes nothing (AC26)', async () => {
    const { hook } = mountCloud();
    hook.result.disconnect();
    expect(Alert.alert).toHaveBeenCalledWith('Disconnect Google Drive?', expect.stringContaining('The backups already there stay.'), expect.any(Array));
    expect(actions.disconnectDrive).not.toHaveBeenCalled();
    lastAlertButtons().find((button) => button.text === 'Disconnect')?.onPress?.();
    await settle();
    expect(actions.disconnectDrive).toHaveBeenCalledTimes(1);
  });
});

describe('useBackupSetting', () => {
  const WEEKLY: AutoBackupSetting = { isEnabled: true, frequency: 'weekly', lastRunAt: null };

  it('shows a change at once, and reads the saved one back when saving fails (AC20)', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(getBackupSetting).mockResolvedValue(WEEKLY);
    vi.mocked(actions.saveAutoBackupSetting).mockRejectedValue(new Error('locked'));
    const hook = renderHook(() => useBackupSetting());
    await settle();
    expect(hook.result.isLoaded).toBe(true);
    hook.result.save({ frequency: 'daily' });
    expect(hook.result.setting.frequency).toBe('daily');
    await settle();
    expect(hook.result.setting.frequency).toBe('weekly');
  });

  it('reads again when a backup announces a change', async () => {
    vi.mocked(getBackupSetting).mockResolvedValueOnce(WEEKLY).mockResolvedValueOnce({ ...WEEKLY, lastRunAt: 1 });
    const hook = renderHook(() => useBackupSetting());
    await settle();
    announceBackupsChanged();
    await settle();
    expect(hook.result.setting.lastRunAt).toBe(1);
  });
});

describe('useBackupFiles', () => {
  it('never lets a slower, older read overwrite a newer one', async () => {
    const older = deferred<BackupFile[]>();
    const newer = deferred<BackupFile[]>();
    vi.mocked(files.listBackups).mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise).mockResolvedValue([MINE]);
    const hook = renderHook(() => useBackupFiles());
    // The open read is still out when the list is asked for again (in a later turn, so it lists again).
    await nextTurn();
    hook.result.refresh();
    newer.resolve([MINE]);
    await settle();
    older.resolve([]);
    await settle();
    expect(hook.result.files).toEqual([MINE]);
  });

  it('clears any downloaded file when the screen comes to the front', () => {
    vi.mocked(files.listBackups).mockResolvedValue([]);
    const hook = renderHook(() => useBackupFiles());
    expect(files.discardIncoming).toHaveBeenCalledWith();
    hook.blur();
    hook.focus();
    expect(files.discardIncoming).toHaveBeenCalledTimes(2);
  });
});

describe('useBackupFileActions', () => {
  function mountActions() {
    const confirmDelete = vi.fn();
    const hook = renderHook(() => useBackupFileActions(useBackupBusy(), confirmDelete));
    return { hook, confirmDelete };
  }

  it('asks first, then deletes, refreshes the list and tells the screen reader', () => {
    vi.mocked(files.deleteBackup).mockImplementation(() => undefined);
    const { hook, confirmDelete } = mountActions();
    hook.result.remove(MINE);
    expect(files.deleteBackup).not.toHaveBeenCalled();
    expect(confirmDelete.mock.calls[0][0].title).toBe(`Delete ${MINE.name}?`);
    confirmDelete.mock.calls[0][0].onConfirm();
    expect(files.deleteBackup).toHaveBeenCalledWith(MINE.uri);
    expect(announced()).toContain(`${MINE.name} deleted.`);
  });

  it('counts a file that was already gone as deleted', () => {
    vi.mocked(files.deleteBackup).mockImplementation(() => {
      throw new Error('gone');
    });
    vi.mocked(files.isBackupOnPhone).mockReturnValue(false);
    const { hook, confirmDelete } = mountActions();
    hook.result.remove(MINE);
    confirmDelete.mock.calls[0][0].onConfirm();
    expect(Alert.alert).not.toHaveBeenCalled();
    expect(announced()).toContain(`${MINE.name} deleted.`);
  });

  it('tells a real delete failure and never announces it as deleted', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.mocked(files.deleteBackup).mockImplementation(() => {
      throw new Error('read-only');
    });
    vi.mocked(files.isBackupOnPhone).mockReturnValue(true);
    const { hook, confirmDelete } = mountActions();
    hook.result.remove(MINE);
    confirmDelete.mock.calls[0][0].onConfirm();
    expect(Alert.alert).toHaveBeenCalledWith('Backup', 'explained: read-only');
    expect(announced()).not.toContain(`${MINE.name} deleted.`);
  });

  it('shares through the busy guard', async () => {
    vi.mocked(files.shareBackup).mockResolvedValue(undefined);
    const { hook } = mountActions();
    hook.result.share(MINE);
    await settle();
    expect(files.shareBackup).toHaveBeenCalledWith(MINE.uri);
  });
});
