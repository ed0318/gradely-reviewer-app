import type { AutoBackupFrequency, AutoBackupSetting } from '@/db/records';
import type { BackupResult, CloudSyncResult } from './actions';
import { PHONE_KEEP } from './cloudSyncRules';
import type { CloudStatus } from './cloudStatus';
import { formatBackupDay, formatBackupMoment } from './backupDates';
import { serverNow } from '@/lib/serverClock';

/**
 * The sentences the Backup screen says that depend on where backups go or on
 * what happened, from the copy deck (`docs/specs/reviewer-backup-copy.md`).
 * Pure, so they are tested. `isIPhone` picks iCloud Drive over Google Drive.
 */

export type AlertText = { title: string; message: string };

export function cloudNameFor(isIPhone: boolean): string {
  return isIPhone ? 'iCloud Drive' : 'Google Drive';
}

/** The alert after Back up now: depends on where the file went (spec Flow). */
export function describeBackedUp(result: BackupResult, isIPhone: boolean): AlertText {
  const cloud = cloudNameFor(isIPhone);
  if (result.where === 'cloud') {
    return {
      title: 'Backed up',
      message: `Your backup is in ${cloud}, in the Gradely Reviewer Backups folder, and locked to your account. No copy was kept on this phone.`,
    };
  }
  if (result.why === 'not-connected') {
    return { title: 'Backed up', message: `${result.file.name} is locked to your account and saved on this phone.` };
  }
  if (result.why === 'offline') {
    return {
      title: 'Saved on this phone',
      message: `You are offline, so the backup is saved on this phone. It goes up to ${cloud} the next time you open Gradely Reviewer online, or when you tap Upload now.`,
    };
  }
  return {
    title: 'Saved on this phone',
    message: `${result.message ?? `It could not be sent to ${cloud}.`} The backup is saved on this phone; tap Upload now to try again.`,
  };
}

/** The alert after Upload now. Always answered: a tap that ends in silence reads as a button that does nothing. Null when the cloud is off. */
export function describeUpload(result: CloudSyncResult, isIPhone: boolean): AlertText | null {
  const cloud = cloudNameFor(isIPhone);
  switch (result.state) {
    case 'off':
      return null;
    case 'offline':
      return {
        title: cloud,
        message: 'You need to connect to the internet to upload your backup. It stays on this phone and uploads by itself when you are back online.',
      };
    case 'not-connected':
    case 'failed':
      return { title: cloud, message: result.message };
    case 'done':
      if (result.uploaded > 0) {
        const count = result.uploaded === 1 ? '1 backup' : `${result.uploaded} backups`;
        return { title: cloud, message: `${count} ${isIPhone ? 'copied to iCloud Drive' : 'uploaded to Google Drive'}, in the Gradely Reviewer Backups folder.` };
      }
      if (result.nothing === 'no-backups') {
        return { title: cloud, message: 'There is no backup on this phone to send yet. Tap Back up now first, and it goes up by itself.' };
      }
      return { title: cloud, message: `Everything is already in ${cloud}. Look for the Gradely Reviewer Backups folder there.` };
  }
}

/** How long after the last backup the next one is owed (`AUTO_BACKUP_INTERVAL_MS`, in words). */
const AUTO_BACKUP_WAIT: Record<AutoBackupFrequency, string> = {
  daily: 'a day',
  weekly: 'a week',
  monthly: '30 days',
};

/** The note under the schedule, with the date of the last automatic backup when there is one. */
export function describeAutoBackup(setting: AutoBackupSetting, now: Date = new Date(serverNow())): string {
  const note = setting.isEnabled
    ? `Runs the first time you open Gradely Reviewer ${AUTO_BACKUP_WAIT[setting.frequency]} or more after the last backup. There is no background scheduler.`
    : 'Automatic backups are off. Only the backups you take yourself are kept.';
  return setting.lastRunAt === null ? note : `${note} Last automatic backup ${formatBackupDay(new Date(setting.lastRunAt), now)}.`;
}

/** The cloud card's two status lines: what is waiting, then when something last went up. */
export function describeCloudStatus(status: CloudStatus, isIPhone: boolean, now: Date = new Date(serverNow())): { state: string; lastUpload: string } {
  let state = 'Connected';
  if (status.isUnavailable) state = 'iCloud Drive is off on this iPhone. Turn it on in Settings.';
  else if (status.waiting > 0) state = `${status.waiting} saved on this phone while offline, not uploaded yet`;
  else if (status.lastUploadAt !== null) state = 'Up to date';
  const lastUpload = status.lastUploadAt !== null ? `Last uploaded ${formatBackupMoment(status.lastUploadAt, now)}` : 'Nothing uploaded yet';
  return { state, lastUpload };
}

/** The four numbered lines under "How uploading works". */
export function describeHowUploadingWorks(setting: AutoBackupSetting, isIPhone: boolean): string[] {
  const cloud = cloudNameFor(isIPhone);
  const restoreLabel = isIPhone ? 'Restore from iCloud' : 'Restore from Drive';
  return [
    `Online, Back up now${setting.isEnabled ? ` and your ${setting.frequency} automatic backup` : ''} go straight to ${cloud}, in a folder called Gradely Reviewer Backups${isIPhone ? ' (the Files app shows it)' : ''}. No copy stays on this phone.`,
    `Offline, a backup is saved on this phone instead (the newest ${PHONE_KEEP} are kept). It goes up the next time you open Gradely Reviewer online, or when you tap Upload now, and then leaves the phone.`,
    `${restoreLabel} restores the newest backup there. Nothing is saved on this phone along the way.`,
    `Every backup sent stays in ${cloud}. Delete old ones there yourself when you no longer need them.`,
  ];
}

export function describeCloudOffer(isIPhone: boolean): string {
  return isIPhone
    ? "Back up straight to your iCloud Drive, so a lost or reset iPhone doesn't take your topics and exams with it. Optional. Uses the Apple Account on this iPhone."
    : "Back up straight to your Google Drive, so a lost or reset phone doesn't take your topics and exams with it. Optional. Gradely Reviewer only sees the files it makes there.";
}

/** The Restore confirmation's second line: when the file was written. */
export function describeFileWritten(createdAt: Date | null, now: Date = new Date(serverNow())): string {
  return createdAt ? `This file was written ${formatBackupDay(createdAt, now)}.` : 'Its date could not be read.';
}
