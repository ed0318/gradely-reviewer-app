import { describe, expect, it } from 'vitest';
import type { AutoBackupSetting } from '@/db/records';
import type { BackupResult, CloudSyncResult } from '../actions';
import { describeAutoBackup, describeBackedUp, describeCloudStatus, describeHowUploadingWorks, describeUpload } from '../backupCopy';
import type { BackupFile } from '../backupFiles';
import { manilaEpoch } from '@/lib/manilaDay';

const FILE: BackupFile = { name: 'gradely-reviewer-backup-2026-12-07-09-30-00.reviewer', uri: 'file:///x', size: 10, createdAt: '2026-12-07T09:30:00.000Z', isMine: true };
const NOW = new Date(manilaEpoch(2026, 12, 8, 12, 0));

describe('describeBackedUp', () => {
  it('names the cloud and the folder when the file went straight there', () => {
    const result: BackupResult = { file: FILE, where: 'cloud' };
    expect(describeBackedUp(result, false)).toEqual({
      title: 'Backed up',
      message: 'Your backup is in Google Drive, in the Gradely Reviewer Backups folder, and locked to your account. No copy was kept on this phone.',
    });
    expect(describeBackedUp(result, true).message).toContain('in iCloud Drive,');
  });

  it('says which file is on the phone when no cloud is connected', () => {
    const result: BackupResult = { file: FILE, where: 'phone', why: 'not-connected' };
    expect(describeBackedUp(result, false).message).toBe(`${FILE.name} is locked to your account and saved on this phone.`);
  });

  it('says the phone is offline and where the file goes next', () => {
    const result: BackupResult = { file: FILE, where: 'phone', why: 'offline' };
    const alert = describeBackedUp(result, true);
    expect(alert.title).toBe('Saved on this phone');
    expect(alert.message).toContain('goes up to iCloud Drive the next time you open Gradely Reviewer online');
  });

  it('gives the reason a failed upload came with, or a plain one', () => {
    const withReason: BackupResult = { file: FILE, where: 'phone', why: 'failed', message: 'Could not reach Google.' };
    expect(describeBackedUp(withReason, false).message).toBe('Could not reach Google. The backup is saved on this phone; tap Upload now to try again.');
    const withoutReason: BackupResult = { file: FILE, where: 'phone', why: 'failed' };
    expect(describeBackedUp(withoutReason, false).message).toMatch(/^It could not be sent to Google Drive\./);
  });
});

describe('describeUpload', () => {
  const answer = (result: CloudSyncResult, isIPhone = false) => describeUpload(result, isIPhone);

  it('says nothing when the cloud is off', () => {
    expect(answer({ state: 'off' })).toBeNull();
  });

  it('counts what went up, in the platform words', () => {
    expect(answer({ state: 'done', uploaded: 1 })?.message).toBe('1 backup uploaded to Google Drive, in the Gradely Reviewer Backups folder.');
    expect(answer({ state: 'done', uploaded: 3 }, true)?.message).toBe('3 backups copied to iCloud Drive, in the Gradely Reviewer Backups folder.');
  });

  it('says why nothing went up', () => {
    expect(answer({ state: 'done', uploaded: 0, nothing: 'no-backups' })?.message).toMatch(/^There is no backup on this phone/);
    expect(answer({ state: 'done', uploaded: 0, nothing: 'up-to-date' })?.message).toBe('Everything is already in Google Drive. Look for the Gradely Reviewer Backups folder there.');
  });

  it('passes a refusal on in its own words, and tells an offline phone to connect', () => {
    expect(answer({ state: 'failed', message: 'Could not upload to Google Drive.' })).toEqual({ title: 'Google Drive', message: 'Could not upload to Google Drive.' });
    expect(answer({ state: 'offline', message: 'x' })?.message).toMatch(/^You need to connect to the internet/);
  });
});

describe('describeAutoBackup', () => {
  const setting = (patch: Partial<AutoBackupSetting>): AutoBackupSetting => ({ isEnabled: true, frequency: 'weekly', lastRunAt: null, ...patch });

  it('says how long it waits for each frequency', () => {
    expect(describeAutoBackup(setting({ frequency: 'daily' }))).toContain('open Gradely Reviewer a day or more');
    expect(describeAutoBackup(setting({ frequency: 'weekly' }))).toContain('a week or more');
    expect(describeAutoBackup(setting({ frequency: 'monthly' }))).toContain('30 days or more');
  });

  it('says it is off, and when the last automatic one ran', () => {
    expect(describeAutoBackup(setting({ isEnabled: false }))).toBe('Automatic backups are off. Only the backups you take yourself are kept.');
    expect(describeAutoBackup(setting({ lastRunAt: manilaEpoch(2026, 12, 7) }), NOW)).toMatch(/ Last automatic backup .*7\.$/);
  });
});

describe('describeCloudStatus', () => {
  const status = { email: 'a@b.c', lastUploadAt: null, waiting: 0, isUnavailable: false };

  it('goes from Connected to Up to date to waiting, with iCloud off first', () => {
    expect(describeCloudStatus(status, false).state).toBe('Connected');
    expect(describeCloudStatus({ ...status, lastUploadAt: 1 }, false).state).toBe('Up to date');
    expect(describeCloudStatus({ ...status, waiting: 2 }, false).state).toBe('2 saved on this phone while offline, not uploaded yet');
    expect(describeCloudStatus({ ...status, waiting: 2, isUnavailable: true }, true).state).toBe('iCloud Drive is off on this iPhone. Turn it on in Settings.');
  });

  it('says nothing is uploaded yet, or when the last one was', () => {
    expect(describeCloudStatus(status, false).lastUpload).toBe('Nothing uploaded yet');
    expect(describeCloudStatus({ ...status, lastUploadAt: manilaEpoch(2026, 12, 7, 15, 4) }, false, NOW).lastUpload).toMatch(/^Last uploaded .* at /);
  });
});

describe('describeHowUploadingWorks', () => {
  const setting: AutoBackupSetting = { isEnabled: true, frequency: 'daily', lastRunAt: null };

  it('has four lines and names the schedule only while it is on', () => {
    const lines = describeHowUploadingWorks(setting, false);
    expect(lines).toHaveLength(4);
    expect(lines[0]).toContain('Back up now and your daily automatic backup go straight to Google Drive');
    expect(describeHowUploadingWorks({ ...setting, isEnabled: false }, false)[0]).toContain('Back up now go straight to');
  });

  it('mentions the Files app and iCloud on iPhone only', () => {
    expect(describeHowUploadingWorks(setting, true)[0]).toContain('(the Files app shows it)');
    expect(describeHowUploadingWorks(setting, true)[2]).toMatch(/^Restore from iCloud /);
    expect(describeHowUploadingWorks(setting, false)[0]).not.toContain('Files app');
  });
});
