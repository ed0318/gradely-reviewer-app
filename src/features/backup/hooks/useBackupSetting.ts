import { useCallback, useEffect, useState } from 'react';
import { openDatabase } from '@/db/client';
import type { AutoBackupSetting } from '@/db/records';
import { DEFAULT_BACKUP_SETTING, getBackupSetting } from '@/db/repositories/backupSettings';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { saveAutoBackupSetting } from '../actions';
import { useBackupsChangeVersion } from '../backupChangeSignal';

export type BackupSettingState = {
  /** False until the database has answered; the default stands in until then. */
  isLoaded: boolean;
  setting: AutoBackupSetting;
  /** Saved on the tap: the screen shows it at once and the database follows. */
  save: (patch: Partial<Pick<AutoBackupSetting, 'isEnabled' | 'frequency'>>) => void;
};

/** The automatic backup setting, from the database, read again when a backup announces a change. */
export function useBackupSetting(): BackupSettingState {
  const [setting, setSetting] = useState(DEFAULT_BACKUP_SETTING);
  const [isLoaded, setIsLoaded] = useState(false);
  const isMountedRef = useIsMountedRef();
  const changeVersion = useBackupsChangeVersion();

  const read = useCallback(() => {
    openDatabase()
      .then(getBackupSetting)
      .then((saved) => {
        if (!isMountedRef.current) return;
        setSetting(saved);
        setIsLoaded(true);
      })
      .catch((error: unknown) => console.warn('[reviewer] the backup setting could not be read', error));
  }, [isMountedRef]);

  useEffect(read, [read, changeVersion]);

  const save = useCallback(
    (patch: Partial<Pick<AutoBackupSetting, 'isEnabled' | 'frequency'>>) => {
      setSetting((current) => ({ ...current, ...patch }));
      saveAutoBackupSetting(patch).catch((error: unknown) => {
        console.warn('[reviewer] could not save the backup setting', error);
        read();
      });
    },
    [read],
  );

  return { isLoaded, setting, save };
}
