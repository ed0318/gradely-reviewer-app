import type { GuidePart } from './guideTypes';

/** The Backup steps name the cloud the phone has: Google Drive on Android, iCloud Drive on iPhone. */
export function buildKeepItSafePart(isIphone: boolean): GuidePart {
  const cloudName = isIphone ? 'iCloud Drive' : 'Google Drive';
  return {
    label: 'KEEP IT SAFE',
    steps: [
      {
        title: 'Back up your topics',
        summary: 'Keep a copy, so a lost phone does not take your topics.',
        todo: [
          'Go to Settings → Your data → Backup and restore.',
          'Tap Back up now. The backup is locked to your account.',
          isIphone
            ? 'Tap Save backups to iCloud Drive. Backups then go to the Gradely Reviewer Backups folder in your iCloud Drive.'
            : 'Tap Connect Google Drive. Backups then go to the Gradely Reviewer Backups folder in your Google Drive.',
          'Under AUTOMATIC BACKUP, turn it On and pick Daily, Weekly or Monthly.',
          isIphone
            ? 'On a new phone, sign in, then tap Restore from iCloud. Or tap Restore file to pick a backup file.'
            : 'On a new phone, sign in, then tap Restore from Drive. Or tap Restore file to pick a backup file.',
          'Restoring replaces what is on the phone. Type RESTORE to confirm.',
        ],
        tip: `A backup opens only in the account that made it. Old backups stay in ${cloudName} until you delete them there.`,
        go: { label: 'Open Backup and restore', href: '/settings/backup' },
      },
      {
        title: 'Sign in on a shared phone',
        summary: 'One phone holds one person’s topics.',
        todo: [
          'Sign in with your own account. If the phone holds another person’s topics, a screen says so.',
          'Type CONFIRM, then tap Send code to the owner’s first name.',
          'Ask the owner for the 6-digit code from their email. Type it, then tap Confirm code.',
          'Tap Save to keep a backup for them, then tap Erase and continue.',
        ],
        tip: 'Erasing removes their topics, questions and exams from this phone. Their points stay safe in their account. To leave everything as it was, tap Sign out.',
      },
    ],
  };
}
