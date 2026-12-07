import type { AutoBackupFrequency, AutoBackupSetting } from '@/db/records';

const DAY_MS = 24 * 60 * 60 * 1000;

/** How long after the last automatic backup the next one is owed. */
export const AUTO_BACKUP_INTERVAL_MS: Record<AutoBackupFrequency, number> = {
  daily: DAY_MS,
  weekly: 7 * DAY_MS,
  monthly: 30 * DAY_MS,
};

/**
 * Whether an automatic backup is owed. Nothing runs in the background, so
 * "weekly" means "the first time the app opens a week or more after the last
 * one". A stamp in the future means the phone's clock went back, and is not
 * believed: waiting for the clock to catch up could mean never.
 */
export function isAutoBackupDue(setting: AutoBackupSetting, nowMs: number): boolean {
  if (!setting.isEnabled) return false;
  if (setting.lastRunAt === null || setting.lastRunAt > nowMs) return true;
  return nowMs - setting.lastRunAt >= AUTO_BACKUP_INTERVAL_MS[setting.frequency];
}
