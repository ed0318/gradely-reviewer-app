import type { AutoBackupSetting } from '@/db/records';
import type { Updater } from '@/lib/query/queryKeys';

export type BackupSettingPatch = Partial<Pick<AutoBackupSetting, 'isEnabled' | 'frequency'>>;

/**
 * The setting after a toggle or a new frequency, as the screen shows it at once. The same object comes back when
 * the patch changes nothing, so a repeated tap draws nothing and reads nothing.
 */
export const backupSettingPatched =
  (patch: BackupSettingPatch): Updater<AutoBackupSetting> =>
  (held) => {
    const isChanged = (patch.isEnabled !== undefined && patch.isEnabled !== held.isEnabled) || (patch.frequency !== undefined && patch.frequency !== held.frequency);
    return isChanged ? { ...held, ...patch } : held;
  };
