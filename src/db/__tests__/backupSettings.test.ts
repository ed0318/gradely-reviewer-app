import { describe, expect, it } from 'vitest';
import { getBackupSetting, resetBackupSetting, saveBackupSetting, stampAutoBackup } from '../repositories/backupSettings';
import { getDriveLink, getICloudOn, getLastUploadAt, linkDrive, listUploadedNames, markUploaded, setDriveFolder, setICloudOn, unlinkDrive } from '../repositories/cloudLink';
import { eraseAllLocalData } from '../repositories/localData';
import { openMigratedMemoryDatabase } from '../testing/memoryDatabase';

describe('the automatic backup setting', () => {
  it('starts on and weekly, never run', async () => {
    expect(await getBackupSetting(await openMigratedMemoryDatabase())).toEqual({ isEnabled: true, frequency: 'weekly', lastRunAt: null });
  });

  it('saves the toggle and the frequency on their own, and says whether anything changed (AC20)', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await saveBackupSetting(database, { isEnabled: false })).toBe(true);
    expect(await saveBackupSetting(database, { isEnabled: false })).toBe(false);
    expect(await getBackupSetting(database)).toMatchObject({ isEnabled: false, frequency: 'weekly' });
    expect(await saveBackupSetting(database, { frequency: 'monthly' })).toBe(true);
    expect(await getBackupSetting(database)).toMatchObject({ isEnabled: false, frequency: 'monthly' });
  });

  it('refuses a frequency the schema does not know', async () => {
    const database = await openMigratedMemoryDatabase();
    await expect(saveBackupSetting(database, { frequency: 'hourly' as 'daily' })).rejects.toThrow();
  });

  it('stamps the last automatic backup that landed, and resets it', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await stampAutoBackup(database, 5_000)).toBe(true);
    expect(await stampAutoBackup(database, 5_000)).toBe(false);
    expect((await getBackupSetting(database)).lastRunAt).toBe(5_000);
    await saveBackupSetting(database, { isEnabled: false, frequency: 'daily' });
    await resetBackupSetting(database);
    expect(await getBackupSetting(database)).toEqual({ isEnabled: true, frequency: 'weekly', lastRunAt: null });
  });
});

describe('the cloud link', () => {
  it('connects Drive, remembers the folder, and disconnects', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await getDriveLink(database)).toBeNull();
    expect(await linkDrive(database, 'ana@gmail.com', 100)).toBe(true);
    expect(await setDriveFolder(database, 'folder-1')).toBe(true);
    expect(await setDriveFolder(database, 'folder-1')).toBe(false);
    expect(await getDriveLink(database)).toEqual({ email: 'ana@gmail.com', folderId: 'folder-1', connectedAt: 100 });
    expect(await unlinkDrive(database)).toBe(true);
    expect(await getDriveLink(database)).toBeNull();
  });

  it('keeps the folder and the upload record when the same account reconnects, and starts over for another', async () => {
    const database = await openMigratedMemoryDatabase();
    await linkDrive(database, 'ana@gmail.com', 100);
    await setDriveFolder(database, 'folder-1');
    await markUploaded(database, 'one.reviewer', 'drive-id-1', 200);
    expect(await linkDrive(database, 'ana@gmail.com', 300)).toBe(false);
    expect((await getDriveLink(database))?.folderId).toBe('folder-1');
    expect(await linkDrive(database, 'ben@gmail.com', 400)).toBe(true);
    expect(await getDriveLink(database)).toEqual({ email: 'ben@gmail.com', folderId: null, connectedAt: 400 });
    expect((await listUploadedNames(database, ['one.reviewer'])).size).toBe(0);
  });

  it('turns iCloud on and off, and records which files landed', async () => {
    const database = await openMigratedMemoryDatabase();
    expect(await getICloudOn(database)).toBe(false);
    expect(await setICloudOn(database, true, 100)).toBe(true);
    expect(await setICloudOn(database, true, 200)).toBe(false);
    expect(await getICloudOn(database)).toBe(true);
    await markUploaded(database, 'a.reviewer', 'a.reviewer', 300);
    await markUploaded(database, 'b.reviewer', 'b.reviewer', 500);
    expect(await listUploadedNames(database, ['a.reviewer', 'c.reviewer'])).toEqual(new Set(['a.reviewer']));
    expect(await listUploadedNames(database, [])).toEqual(new Set());
    expect(await getLastUploadAt(database)).toBe(500);
    expect(await setICloudOn(database, false, 600)).toBe(true);
    expect(await getICloudOn(database)).toBe(false);
  });
});

describe('after a hand-over erase (AC27)', () => {
  it('forgets Drive, iCloud and every upload, and puts the schedule back to its default', async () => {
    const database = await openMigratedMemoryDatabase();
    await linkDrive(database, 'ana@gmail.com', 100);
    await setICloudOn(database, true, 100);
    await markUploaded(database, 'a.reviewer', 'id', 100);
    await saveBackupSetting(database, { isEnabled: false, frequency: 'daily' });
    await stampAutoBackup(database, 9_000);

    await eraseAllLocalData(database);
    expect(await getDriveLink(database)).toBeNull();
    expect(await getICloudOn(database)).toBe(false);
    expect(await getLastUploadAt(database)).toBeNull();
    expect(await getBackupSetting(database)).toEqual({ isEnabled: true, frequency: 'weekly', lastRunAt: null });
  });
});
