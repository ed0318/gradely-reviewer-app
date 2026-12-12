import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { BackupFile } from '../backupFiles';

/**
 * The cloud card and the files list read together on every return to the Backup screen; they share one listing of
 * the phone's backups folder. Only reads that start in the same turn of the event loop share it, and a listing
 * started before the backups changed is not shared with a read made after.
 */

vi.mock('@/db/client', () => ({ openDatabase: vi.fn(async () => ({})) }));
vi.mock('../backupFiles', () => ({ listBackups: vi.fn() }));
vi.mock('../cloudStatus', () => ({ readCloudStatus: vi.fn(), readIsCloudOn: vi.fn(async () => true) }));

const { listBackups } = await import('../backupFiles');
const { readCloudStatus, readIsCloudOn } = await import('../cloudStatus');
const { announceBackupsChanged } = await import('../backupChangeSignal');
const { readBackupFilesNow, readCloudStatusNow } = await import('../queries');

const file = (name: string): BackupFile => ({ name, uri: `file:///backups/${name}`, size: 10, createdAt: '2026-12-01T00:00:00.000Z', isMine: true });
const nextTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));
const listFolder = vi.mocked(listBackups);
const readCloud = vi.mocked(readCloudStatus);
const readCloudOn = vi.mocked(readIsCloudOn);

beforeEach(async () => {
  await nextTurn(); // a listing the last test shared is forgotten by now
  vi.clearAllMocks();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  readCloud.mockResolvedValue(null);
  readCloudOn.mockResolvedValue(true);
});

describe('one folder listing for the card and the list', () => {
  it('reads together: one listing, handed to both', async () => {
    listFolder.mockResolvedValue([file('a.reviewer')]);
    const [files] = await Promise.all([readBackupFilesNow(), readCloudStatusNow()]);
    expect(listFolder).toHaveBeenCalledTimes(1);
    expect(files.map((entry) => entry.name)).toEqual(['a.reviewer']);
    expect(readCloud).toHaveBeenCalledTimes(1);
    expect(readCloud.mock.calls[0][0]).toBe(files);
  });

  it('the card first and the list second: still one listing', async () => {
    listFolder.mockResolvedValue([file('a.reviewer')]);
    const card = readCloudStatusNow();
    const list = readBackupFilesNow();
    await Promise.all([card, list]);
    expect(listFolder).toHaveBeenCalledTimes(1);
  });

  it('a read in a later turn lists again, even while the first listing is still out: a newer read is never answered from an older listing', async () => {
    let finishOld: (files: BackupFile[]) => void = () => undefined;
    listFolder.mockImplementationOnce(() => new Promise<BackupFile[]>((resolve) => (finishOld = resolve)));
    const older = readBackupFilesNow();
    await nextTurn();
    listFolder.mockResolvedValueOnce([file('a.reviewer'), file('b.reviewer')]);
    const newer = await readBackupFilesNow();
    finishOld([file('a.reviewer')]);
    expect(await older).toHaveLength(1);
    expect(newer).toHaveLength(2);
    expect(listFolder).toHaveBeenCalledTimes(2);
  });

  it('a change announced while a listing is out: the read after it lists again and sees the new file', async () => {
    let finishOld: (files: BackupFile[]) => void = () => undefined;
    listFolder.mockImplementationOnce(() => new Promise<BackupFile[]>((resolve) => (finishOld = resolve)));
    const before = readBackupFilesNow();
    announceBackupsChanged();
    listFolder.mockResolvedValueOnce([file('a.reviewer'), file('new.reviewer')]);
    const after = await readCloudStatusNow();
    finishOld([file('a.reviewer')]);
    expect(await before).toHaveLength(1);
    expect(after).toBeNull();
    expect(listFolder).toHaveBeenCalledTimes(2);
    expect(readCloud.mock.calls[0][0]).toHaveLength(2);
  });

  it('a failed listing fails both reads, and the next read lists again', async () => {
    listFolder.mockRejectedValueOnce(new Error('no folder'));
    const results = await Promise.allSettled([readBackupFilesNow(), readCloudStatusNow()]);
    expect(results.map((result) => result.status)).toEqual(['rejected', 'rejected']);
    expect(listFolder).toHaveBeenCalledTimes(1);
    await nextTurn();
    listFolder.mockResolvedValueOnce([]);
    await expect(readBackupFilesNow()).resolves.toEqual([]);
    expect(listFolder).toHaveBeenCalledTimes(2);
  });

  it('with the cloud off, a failed listing still reads as off (null), not as an error, and the cloud is never read', async () => {
    readCloudOn.mockResolvedValue(false);
    listFolder.mockRejectedValueOnce(new Error('no folder'));
    await expect(readCloudStatusNow()).resolves.toBeNull();
    expect(readCloud).not.toHaveBeenCalled();
  });

  it('with the cloud off, the files list still reports a failed listing, and it shares the one listing with the card', async () => {
    readCloudOn.mockResolvedValue(false);
    listFolder.mockRejectedValueOnce(new Error('no folder'));
    const results = await Promise.allSettled([readBackupFilesNow(), readCloudStatusNow()]);
    expect(results.map((result) => result.status)).toEqual(['rejected', 'fulfilled']);
    expect(listFolder).toHaveBeenCalledTimes(1);
  });
});
