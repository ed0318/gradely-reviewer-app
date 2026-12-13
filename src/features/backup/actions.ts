import { Platform } from 'react-native';
import { openDatabase, queueWrite } from '@/db/client';
import type { AutoBackupSetting, Profile } from '@/db/records';
import { getProfile } from '@/db/repositories/account';
import { BackupContentError, hasPendingCharge, restoreBackupTables } from '@/db/repositories/backupRestore';
import { getBackupSetting, saveBackupSetting, stampAutoBackup } from '@/db/repositories/backupSettings';
import {
  getDriveLink,
  getICloudOn,
  linkDrive,
  listUploadedNames,
  markUploaded,
  setDriveFolder,
  setICloudOn,
  unlinkDrive,
} from '@/db/repositories/cloudLink';
import { reconcileExamReminders } from '@/features/exams/actions';
import { clearFutureNoticesBeforeReschedule } from '@/features/notices/restoreNotices';
import { announceExamsChanged } from '@/features/exams/examsChangeSignal';
import { invalidateQueries } from '@/lib/query/queryInvalidation';
import { announceTopicsChanged } from '@/features/topics/topicsChangeSignal';
import { deletePhotoFile } from '@/features/account/profilePhoto';
import { cancelAllExamReminders } from '@/notifications/examReminders';
import { reconcileStudyReminder } from '@/notifications/studyReminder';
import { isAutoBackupDue } from './autoBackupDue';
import { announceBackupsChanged } from './backupChangeSignal';
import { buildBackupPayload } from './backupBuilder';
import { BackupError, GENERIC_BACKUP_FAILURE, RESTORE_REFUSALS, UPLOAD_OFFLINE_MESSAGE } from './backupErrors';
import {
  deleteBackup,
  discardIncoming,
  importThroughTemp,
  listBackups,
  readBackup,
  readBackupText,
  saveDownloadedBackup,
  writeBackup,
  type BackupFile,
} from './backupFiles';
import type { BackupIdentity } from './backupEnvelope';
import { prefetchBackupKey, readBackupIdentity, readFreshBackupIdentity } from './backupIdentity';
import { writePhotoFromBackup } from './backupPhoto';
import { pendingUploads, toPruneOnPhone, type CloudFile } from './cloudSyncRules';
import {
  connectGoogleDrive,
  disconnectGoogleDrive,
  downloadDriveFile,
  DriveError,
  ensureFolder,
  listDriveBackups,
  openDrive,
  uploadBackup,
} from './googleDrive';
import { copyOutOfICloud, isICloudAvailable, ICloudError, listICloud, saveToICloud } from './iCloudDrive';
import { isOnline } from './reachability';
import { logAction } from '@/devLog/actionLog';
import { serverNow } from '@/lib/serverClock';

/**
 * The backup flows, as gradely-app's `features/backup/actions.ts` runs them:
 * Back up now, the automatic backup and the cloud upload, and the restore.
 * Failures that need telling are thrown as `BackupError`, `DriveError` or
 * `ICloudError`, which already carry the sentence for the person
 * (`explainBackupError`).
 */

export function explainBackupError(error: unknown): string {
  if (error instanceof BackupError || error instanceof DriveError || error instanceof ICloudError) return error.message;
  return GENERIC_BACKUP_FAILURE;
}

const isIPhone = Platform.OS === 'ios';

/** The Backup screen's write: the toggle or the frequency, saved on the tap. */
export async function saveAutoBackupSetting(patch: Partial<Pick<AutoBackupSetting, 'isEnabled' | 'frequency'>>): Promise<boolean> {
  logAction('Backup › Save auto backup setting');
  // Announces nothing: the screen that saved already shows the change (`backupSettingPatched`), and nothing else shows it.
  return queueWrite((database) => saveBackupSetting(database, patch));
}

/** Where a backup ended up, and why it stayed on the phone when it did. */
export type BackupResult =
  | { file: BackupFile; where: 'cloud' }
  | { file: BackupFile; where: 'phone'; why: 'not-connected' | 'offline' | 'failed'; message?: string };

/** Whether this phone sends backups to the cloud: iCloud Drive turned on (iPhone), or Google Drive linked (Android). */
async function isCloudConnected(): Promise<boolean> {
  const database = await openDatabase();
  return isIPhone ? getICloudOn(database) : (await getDriveLink(database)) !== null;
}

async function requireBackupIdentity(): Promise<BackupIdentity> {
  const identity = await readBackupIdentity();
  if (!identity) throw new BackupError('no-key');
  return identity;
}

/** Reading the tables is the first 80% of Back up now; sealing and writing the file is the rest. */
const READ_SHARE = 0.8;

/** Reads the data and writes the sealed file into the phone's backups: the start of every backup. */
async function writeToPhone(onProgress?: (fraction: number) => void, signal?: AbortSignal): Promise<BackupFile> {
  // The key first: with none on the phone and no connection there is nothing to read for.
  const identity = await requireBackupIdentity();
  const payload = await buildBackupPayload({ signal, onProgress: (fraction) => onProgress?.(fraction * READ_SHARE) });
  const file = await writeBackup(payload, identity, { signal, onProgress: (fraction) => onProgress?.(READ_SHARE + fraction * (1 - READ_SHARE)) });
  announceBackupsChanged();
  return file;
}

/**
 * Deletes the person's own backups on this phone beyond the newest `PHONE_KEEP`.
 * Never fails the backup that called it: the new file is already written, and
 * anything left is removed after the next one.
 */
async function keepNewestOnPhone(): Promise<void> {
  try {
    for (const old of toPruneOnPhone(await listBackups())) deleteBackup(old.uri);
    announceBackupsChanged();
  } catch (error) {
    console.warn('[reviewer] an old backup was not removed', error);
  }
}

/**
 * Takes a backup now, from the database as it is.
 *
 * With Google Drive or iCloud Drive connected and the phone online, it goes
 * straight there and no copy stays on the phone. Offline, with no cloud
 * connected, or when the upload fails, it stays on the phone with the two before
 * it (older ones of the person's own are deleted) and goes up the next time the
 * phone is online and the app opens, or when the person taps Upload now.
 * `onProgress` gets 0 to 1; `stages.onWritten` is called once the file is on the phone (from then on
 * Cancel changes nothing, the file is kept) and `stages.onUploading` as the upload starts.
 * Aborting `signal` while it is being written stops it with `BackupCancelled`,
 * leaving the phone's backups as they were.
 */
export async function backUpNow(
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
  stages: { onWritten?: () => void; onUploading?: () => void } = {},
): Promise<BackupResult> {
  logAction('Backup › Back up now');
  return takeBackup(onProgress, signal, stages);
}

/** The backup itself, with no log line: the scheduled one calls it too, and nobody tapped anything. */
async function takeBackup(
  onProgress?: (fraction: number) => void,
  signal?: AbortSignal,
  stages: { onWritten?: () => void; onUploading?: () => void } = {},
): Promise<BackupResult> {
  const file = await writeToPhone(onProgress, signal);
  stages.onWritten?.();
  if (!(await isCloudConnected())) {
    await keepNewestOnPhone();
    return { file, where: 'phone', why: 'not-connected' };
  }
  if (!(await isOnline())) {
    await keepNewestOnPhone();
    return { file, where: 'phone', why: 'offline' };
  }
  stages.onUploading?.();
  // An uploaded file is deleted from the phone, so one still there did not go.
  const isStillOnPhone = async () => (await listBackups()).some((candidate) => candidate.name === file.name);
  let result = await syncToCloud();
  // A run already going when this file was written (the launch upload) may have
  // listed the phone's backups before it; one more run sends it.
  if (result.state === 'done' && (await isStillOnPhone())) result = await syncToCloud();
  if (result.state === 'done' && !(await isStillOnPhone())) return { file, where: 'cloud' };
  await keepNewestOnPhone();
  if (result.state === 'offline') return { file, where: 'phone', why: 'offline' };
  return { file, where: 'phone', why: 'failed', message: 'message' in result ? result.message : undefined };
}

/**
 * Takes a backup if one is owed, and records it when it lands. Deliberately
 * silent: a failure (offline, no key) is not worth an alert when the next launch
 * will simply try again, and it does not count as the period's backup.
 */
export async function runAutoBackupIfDue(nowMs: number = serverNow()): Promise<boolean> {
  const setting = await getBackupSetting(await openDatabase());
  if (!isAutoBackupDue(setting, nowMs)) return false;
  try {
    await takeBackup();
  } catch (error) {
    console.warn('[reviewer] the automatic backup did not run', error);
    return false;
  }
  if (await queueWrite((database) => stampAutoBackup(database, nowMs))) announceBackupsChanged();
  return true;
}

/**
 * The launch check. A backup owed on the person's daily, weekly or monthly
 * setting is taken, straight to the cloud when it can go. Then anything still
 * waiting on the phone from a time it was offline goes up, if the phone is
 * online now. Nothing here runs in the background: a phone that stays offline
 * tries again at the next launch.
 */
export async function runScheduledBackup(nowMs: number = serverNow()): Promise<void> {
  await prefetchBackupKey();
  await runAutoBackupIfDue(nowMs);
  await syncToCloud();
}

/* ---------------------------------------------------------------- restore */

export type RestoreOutcome =
  /** `profile` is the profile as it is now, with the restored photo's path when the backup had one. */
  | { kind: 'restored'; profile: Profile | null }
  /** Nothing was changed; `message` says why, for the Restore alert. */
  | { kind: 'refused'; message: string };

const refuse = (message: string): RestoreOutcome => ({ kind: 'refused', message });

function describeRestoreFailure(error: unknown): RestoreOutcome {
  if (error instanceof BackupContentError) {
    switch (error.reason) {
      case 'pending-charge':
        return refuse(RESTORE_REFUSALS.pendingCharge);
      case 'newer':
        return refuse(RESTORE_REFUSALS.newer);
      case 'too-old':
        return refuse(RESTORE_REFUSALS.tooOld);
      case 'damaged':
        return refuse(RESTORE_REFUSALS.damaged);
    }
  }
  console.warn('[reviewer] the backup could not be restored', error);
  return refuse(RESTORE_REFUSALS.failed);
}

/**
 * Replaces the topics, questions, exams and scores on this phone with a
 * backup's. Points and the account are never touched.
 *
 * Refused, before anything is written, while an exam charge is pending, when
 * there is no key, or when the file's version cannot be read. The key is read
 * fresh when online and falls back to the one on the phone, so a restore works
 * offline. Reminders: the old ones are cancelled first (their ids are about to
 * be forgotten), and the future ones are scheduled again afterwards.
 */
export async function restoreBackupFile(file: BackupFile): Promise<RestoreOutcome> {
  logAction('Backup › Restore');
  const database = await openDatabase();
  if (await hasPendingCharge(database)) return refuse(RESTORE_REFUSALS.pendingCharge);
  const identity = await readFreshBackupIdentity();
  if (!identity) return refuse(RESTORE_REFUSALS.noKey);
  const payload = readBackup(file.uri, identity);
  const previousPhotoPath = (await getProfile(database))?.photoPath ?? null;

  await cancelAllExamReminders();
  let newPhotoPath: string | undefined;
  try {
    // Written before the transaction so a full disk fails the restore with nothing changed.
    newPhotoPath = payload.photo ? writePhotoFromBackup(payload.photo) : undefined;
    await queueWrite((writer) => restoreBackupTables(writer, payload, { photoPath: newPhotoPath }));
  } catch (error) {
    if (newPhotoPath) deletePhotoFile(newPhotoPath);
    return describeRestoreFailure(error);
  } finally {
    await rescheduleReminders();
  }

  if (newPhotoPath && previousPhotoPath && previousPhotoPath !== newPhotoPath) deletePhotoFile(previousPhotoPath);
  announceTopicsChanged();
  announceExamsChanged();
  announceBackupsChanged();
  // Every screen shows the old phone's data until it reads again: the three announcements above name the roots, this names the rest.
  invalidateQueries();
  return { kind: 'restored', profile: await getProfile(database) };
}

/**
 * Future scheduled exams get their reminder again, and so does the daily study
 * reminder (cancelling every notification took it too). A failure here never
 * undoes or hides a restore.
 */
async function rescheduleReminders(): Promise<void> {
  // Rows for reminders still to come would be listed twice once scheduling logs them under new ids.
  await clearFutureNoticesBeforeReschedule();
  try {
    await reconcileExamReminders();
  } catch (error) {
    console.warn('[reviewer] exam reminders were not rescheduled after a restore', error);
  }
  await reconcileStudyReminder();
}

/* ----------------------------------------------------------- Google Drive */

/**
 * Connects Google Drive: the person picks an account and allows it. Resolves to
 * the account's email, or null when they backed out.
 */
export async function connectDrive(): Promise<string | null> {
  logAction('Backup › Connect Google Drive');
  const email = await connectGoogleDrive();
  if (!email) return null;
  await queueWrite((database) => linkDrive(database, email, serverNow()));
  announceBackupsChanged();
  return email;
}

/** Stops uploading and forgets the Google account on this phone. What is in Drive stays. */
export async function disconnectDrive(): Promise<void> {
  logAction('Backup › Disconnect Google Drive');
  await disconnectGoogleDrive();
  await queueWrite(unlinkDrive);
  announceBackupsChanged();
}

export type CloudSyncResult =
  | { state: 'off' }
  /** `nothing` says why none went up: no backup of this account on the phone yet, or all of them already there. */
  | { state: 'done'; uploaded: number; nothing?: 'no-backups' | 'up-to-date' }
  | { state: 'offline' | 'not-connected' | 'failed'; message: string };

let syncing: Promise<CloudSyncResult> | null = null;

/**
 * Sends the backups waiting on this phone to the person's cloud (Google Drive on
 * Android, iCloud Drive on iPhone), where they stay until the person deletes
 * them, and removes each from the phone once it is there. Runs after Back up
 * now, at launch and when the person taps Upload now. Offline, the files stay on
 * the phone. One run at a time.
 */
export function syncToCloud(): Promise<CloudSyncResult> {
  if (!syncing) {
    syncing = (isIPhone ? runICloudSync() : runDriveSync()).finally(() => {
      syncing = null;
    });
  }
  return syncing;
}

const OFFLINE_RESULT: CloudSyncResult = { state: 'offline', message: UPLOAD_OFFLINE_MESSAGE };

function describeNothingToSend(files: readonly BackupFile[]): CloudSyncResult {
  return { state: 'done', uploaded: 0, nothing: files.some((file) => file.isMine) ? 'up-to-date' : 'no-backups' };
}

async function runDriveSync(): Promise<CloudSyncResult> {
  const database = await openDatabase();
  const link = await getDriveLink(database);
  if (!link) return { state: 'off' };
  try {
    const files = await listBackups();
    const uploaded = await listUploadedNames(database, files.map((file) => file.name));
    const pending = pendingUploads(files, uploaded);
    if (pending.length === 0) return describeNothingToSend(files);
    if (!(await isOnline())) return OFFLINE_RESULT;

    const drive = await openDrive(link.email);
    const folderId = await ensureFolder(drive, link.folderId);
    if (folderId !== link.folderId) await queueWrite((writer) => setDriveFolder(writer, folderId));

    for (const file of pending) {
      const cloudFileId = await uploadBackup(drive, folderId, file.name, readBackupText(file.uri));
      await queueWrite((writer) => markUploaded(writer, file.name, cloudFileId, serverNow()));
      // In Drive now, so it leaves the phone.
      deleteBackup(file.uri);
      announceBackupsChanged();
    }
    return { state: 'done', uploaded: pending.length };
  } catch (error) {
    announceBackupsChanged();
    if (error instanceof DriveError) return { state: error.kind, message: error.kind === 'offline' ? UPLOAD_OFFLINE_MESSAGE : error.message };
    console.warn('[reviewer] the Google Drive upload failed', error);
    return { state: 'failed', message: 'Could not upload to Google Drive.' };
  }
}

/** The backups in Drive, newest first, for restoring one. Needs a connection. */
async function listDriveRestorePoints(): Promise<CloudFile[]> {
  const link = await getDriveLink(await openDatabase());
  if (!link) throw new DriveError('not-connected', 'Connect Google Drive first.');
  const drive = await openDrive(link.email);
  const folderId = await ensureFolder(drive, link.folderId);
  if (folderId !== link.folderId) await queueWrite((writer) => setDriveFolder(writer, folderId));
  return listDriveBackups(drive, folderId);
}

/**
 * Brings one backup down from Drive to be restored. It waits outside the
 * phone's backups and is deleted once the restore is done or abandoned
 * (`discardIncoming`): restoring from Drive keeps no copy on the phone.
 */
async function downloadFromDrive(file: CloudFile): Promise<BackupFile> {
  const link = await getDriveLink(await openDatabase());
  if (!link) throw new DriveError('not-connected', 'Connect Google Drive first.');
  const drive = await openDrive(link.email);
  return saveDownloadedBackup(file.name, await downloadDriveFile(drive, file.id), { toRestore: true });
}

/**
 * The newest backup in Google Drive or iCloud Drive, brought down to be
 * restored, or null when there is none there. Restore from Drive takes the
 * latest without asking which; an older one can still be picked from the Drive
 * or Files app with Restore file.
 */
export async function fetchLatestFromCloud(): Promise<BackupFile | null> {
  logAction('Backup › Get latest from cloud');
  discardIncoming();
  const points = await (isIPhone ? listICloudRestorePoints() : listDriveRestorePoints());
  const latest = points[0];
  if (!latest) return null;
  return isIPhone ? copyFromICloud(latest) : downloadFromDrive(latest);
}

/* ----------------------------------------------------------- iCloud Drive */

const ICLOUD_OFF_MESSAGE = 'iCloud Drive is off on this iPhone. Turn it on in Settings, under your name, then iCloud.';

/**
 * Turns iCloud Drive backup on (iPhone). Refused, with the reason, when the
 * phone is not signed in to iCloud or iCloud Drive is off.
 */
export async function turnOnICloud(): Promise<void> {
  logAction('Backup › Turn on iCloud Drive');
  if (!(await isICloudAvailable())) throw new ICloudError('unavailable', ICLOUD_OFF_MESSAGE);
  await queueWrite((database) => setICloudOn(database, true, serverNow()));
  announceBackupsChanged();
}

/** Stops copying backups to iCloud Drive. What is there stays. */
export async function turnOffICloud(): Promise<void> {
  logAction('Backup › Turn off iCloud Drive');
  await queueWrite((database) => setICloudOn(database, false, serverNow()));
  announceBackupsChanged();
}

/** Copies waiting backups into the iCloud Drive folder; iOS uploads them when it has a connection. They stay there until the person deletes them. */
async function runICloudSync(): Promise<CloudSyncResult> {
  const database = await openDatabase();
  if (!(await getICloudOn(database))) return { state: 'off' };
  if (!(await isICloudAvailable())) return { state: 'not-connected', message: ICLOUD_OFF_MESSAGE };
  try {
    const files = await listBackups();
    const uploaded = await listUploadedNames(database, files.map((file) => file.name));
    const pending = pendingUploads(files, uploaded);
    if (pending.length === 0) return describeNothingToSend(files);
    // iOS uploads what is copied in whenever it has a connection, but it cannot
    // say so from here. Offline, the files stay in the phone's backups until the
    // phone is online, so "waiting" and the caption tell the truth.
    if (!(await isOnline())) return OFFLINE_RESULT;

    for (const file of pending) {
      await saveToICloud(file.uri, file.name);
      await queueWrite((writer) => markUploaded(writer, file.name, file.name, serverNow()));
      // In iCloud Drive now, so it leaves the phone's own backups.
      deleteBackup(file.uri);
      announceBackupsChanged();
    }
    return { state: 'done', uploaded: pending.length };
  } catch (error) {
    announceBackupsChanged();
    if (error instanceof ICloudError) return { state: error.kind === 'unavailable' ? 'not-connected' : 'failed', message: error.message };
    console.warn('[reviewer] the iCloud Drive copy failed', error);
    return { state: 'failed', message: 'Could not copy to iCloud Drive.' };
  }
}

/** The backups in the iCloud Drive folder, newest first, for restoring one. */
async function listICloudRestorePoints(): Promise<CloudFile[]> {
  if (!(await isICloudAvailable())) throw new ICloudError('unavailable', ICLOUD_OFF_MESSAGE);
  return (await listICloud())
    .map((file): CloudFile => ({ id: file.name, name: file.name, createdTime: new Date(file.modifiedMs).toISOString(), size: file.size || undefined }))
    .sort((left, right) => right.createdTime.localeCompare(left.createdTime));
}

/** Brings one backup out of iCloud Drive (downloading it first if needed) to be restored, keeping no copy on the phone. */
async function copyFromICloud(file: CloudFile): Promise<BackupFile> {
  return importThroughTemp(file.name, (uri) => copyOutOfICloud(file.name, uri), { toRestore: true });
}
