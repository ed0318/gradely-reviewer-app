import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { NEXT_VIBRATION_HINT } from '../nextVibrationHint';
import { saveNextVibrationChoice } from '../preferenceActions';
import { usePreferences } from './usePreferences';

/**
 * The Vibration switch in Settings › Notifications (Ed 18 Dec): a light tap on Next, on iPhone and Android (haptics).
 * Null until the preferences file is read.
 */
export function useVibrationSettingsRow(): SettingRow | null {
  const { status, preferences } = usePreferences();
  if (status === 'loading') return null;
  return {
    icon: 'vibrate',
    label: 'Vibration',
    hint: NEXT_VIBRATION_HINT,
    switch: { isOn: preferences.exam.isNextVibrationOn, onToggle: (isOn) => void saveNextVibrationChoice(isOn) },
  };
}
