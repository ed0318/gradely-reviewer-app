/**
 * Everything that goes wrong in a backup that the person has to be told about.
 * Each error carries the sentence to show (the copy deck's wording), and a code
 * for the caller that has to decide something.
 */
export type BackupErrorCode =
  | 'no-key'
  | 'key-not-ready'
  | 'key-invalid'
  | 'not-a-backup'
  | 'incomplete'
  | 'damaged'
  | 'gone'
  | 'newer-format'
  | 'older-format'
  | 'wrong-account'
  | 'cannot-open'
  | 'cannot-share';

const ERROR_MESSAGES: Record<BackupErrorCode, string> = {
  'no-key': 'Connect to the internet once so backups can be locked to your account.',
  'key-not-ready': 'Backups are not available yet. Try again later.',
  'key-invalid': 'The key for this backup is not valid.',
  'not-a-backup': 'That file is not a Gradely Reviewer backup.',
  incomplete: 'That backup file is incomplete.',
  damaged: 'That backup file is damaged.',
  gone: 'That backup file is no longer on this device.',
  'newer-format': 'That backup was written by a newer version of Gradely Reviewer. Update the app to restore it.',
  'older-format': 'That backup was written by an earlier version of Gradely Reviewer and cannot be restored.',
  'wrong-account': 'This backup belongs to a different Gradely Reviewer account. Sign in as that account to restore it.',
  'cannot-open': 'This backup could not be opened. It was not written by this account, or the file has been changed.',
  'cannot-share': 'This device cannot share files.',
};

export class BackupError extends Error {
  constructor(readonly code: BackupErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.name = 'BackupError';
  }
}

/** A backup stopped by the person. Its half-written file is already gone. */
export class BackupCancelled extends Error {
  constructor() {
    super('The backup was cancelled.');
    this.name = 'BackupCancelled';
  }
}

export function stopIfCancelled(signal?: AbortSignal): void {
  if (signal?.aborted) throw new BackupCancelled();
}

/** The refusals a restore gives before it writes anything, worded for the Restore alert. */
export const RESTORE_REFUSALS = {
  pendingCharge: 'An exam charge is still being confirmed. Go online, wait a moment, then restore.',
  noKey: 'Connect to the internet once so this backup can be opened with your account.',
  newer: 'That backup was made by a newer version of Gradely Reviewer. Update the app, then restore. Nothing on this device has been changed.',
  tooOld: 'That backup is too old to be read. Nothing on this device has been changed.',
  damaged: 'That backup could not be restored. Its contents are damaged. Nothing on this device has been changed.',
  failed: 'That backup could not be restored. Nothing on this device has been changed.',
} as const;

/** Shown for any failure that is not one of ours. */
export const GENERIC_BACKUP_FAILURE = 'Something went wrong. Nothing on this device has been changed.';

/** Said when an upload cannot start because the phone has no connection. */
export const UPLOAD_OFFLINE_MESSAGE = 'You need to connect to the internet to upload your backup. It stays on this phone until then.';
