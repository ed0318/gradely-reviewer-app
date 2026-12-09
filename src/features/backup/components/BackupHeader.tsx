import React from 'react';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { formatBackupShortDay } from '../backupDates';

/** The top of Backup and restore: Back to Settings, when the last backup was made, then the screen's name. */
export function BackupHeader({ lastBackupDate }: { lastBackupDate: Date | null }) {
  return <PushedScreenHeader backLabel="Settings" eyebrow={lastBackupDate ? `LAST BACKUP ${formatBackupShortDay(lastBackupDate)}` : 'NO BACKUP YET'} title="Backup and restore" />;
}
