import type { AutoBackupFrequency, AutoBackupSetting } from '@/db/records';

export const FREQUENCY_LABELS: Record<AutoBackupFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  monthly: 'Monthly',
};

/** What Settings' "Your data" group says about the automatic backup: the row's value, and whether the "Backup off" badge shows. */
export function summarizeBackupSetting(setting: AutoBackupSetting): { value: string; isOff: boolean } {
  return setting.isEnabled ? { value: FREQUENCY_LABELS[setting.frequency], isOff: false } : { value: 'Off', isOff: true };
}
