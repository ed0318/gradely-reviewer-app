import { useCallback } from 'react';
import type { AutoBackupFrequency } from '@/db/records';
import { announceForScreenReader } from '../backupAnnounce';
import { useBackupSetting, type BackupSettingState } from './useBackupSetting';

export type AutoBackupControls = {
  isLoaded: BackupSettingState['isLoaded'];
  setting: BackupSettingState['setting'];
  toggle: () => void;
  chooseFrequency: (frequency: AutoBackupFrequency) => void;
};

/**
 * The automatic backup card's two controls. The switch is spoken by the
 * platform itself (iOS and TalkBack both read a switch change), so only the
 * frequency, which is a radio, is announced here.
 */
export function useAutoBackupControls(): AutoBackupControls {
  const { isLoaded, setting, save } = useBackupSetting();

  const toggle = useCallback(() => save({ isEnabled: !setting.isEnabled }), [save, setting.isEnabled]);
  const chooseFrequency = useCallback(
    (frequency: AutoBackupFrequency) => {
      save({ frequency });
      announceForScreenReader(`Automatic backup set to ${frequency}.`);
    },
    [save],
  );

  return { isLoaded, setting, toggle, chooseFrequency };
}
