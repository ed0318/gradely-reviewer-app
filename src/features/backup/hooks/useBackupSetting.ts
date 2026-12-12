import { useCallback } from 'react';
import type { AutoBackupSetting } from '@/db/records';
import { DEFAULT_BACKUP_SETTING } from '@/db/repositories/backupSettings';
import { useLocalQuery } from '@/lib/query';
import { updateQueryDataThenRereadAfter } from '@/lib/query/queryInvalidation';
import { saveAutoBackupSetting } from '../actions';
import { backupSettingPatched, type BackupSettingPatch } from '../cache';
import { BACKUP_SETTING_KEY, readBackupSettingNow } from '../queries';

export type BackupSettingState = {
  /** False until the database has answered; the default stands in until then. */
  isLoaded: boolean;
  setting: AutoBackupSetting;
  /** Saved on the tap: the screen shows it at once and the database follows. */
  save: (patch: BackupSettingPatch) => void;
};

/**
 * The automatic backup setting, as the query `['settings', 'backup']`. Read when the screen opens and when a
 * backup, an upload or a restore marks it stale (the last-run time moves). A change made here goes straight
 * into the query, with no read; one that fails to save is read back.
 */
export function useBackupSetting(): BackupSettingState {
  const { data, refetch } = useLocalQuery({ queryKey: BACKUP_SETTING_KEY, queryFn: readBackupSettingNow });

  const save = useCallback(
    (patch: BackupSettingPatch) => {
      const written = saveAutoBackupSetting(patch);
      // A read already out refuses the update; that query then reads again only after the write has landed.
      updateQueryDataThenRereadAfter<AutoBackupSetting>(BACKUP_SETTING_KEY, backupSettingPatched(patch), written);
      written.catch((error: unknown) => {
        console.warn('[reviewer] could not save the backup setting', error);
        refetch();
      });
    },
    [refetch],
  );

  return { isLoaded: data !== undefined, setting: data ?? DEFAULT_BACKUP_SETTING, save };
}
