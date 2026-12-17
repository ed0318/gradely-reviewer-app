import { Platform } from 'react-native';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { saveNextVibrationChoice } from '../preferenceActions';
import { usePreferences } from './usePreferences';

/**
 * The Vibration switch in Settings › Notifications (Ed 18 Dec). Android only: iOS has no vibration on Next until
 * haptics come in a store build. Null on iOS and until the preferences file is read.
 */
export function useVibrationSettingsRow(): SettingRow | null {
  const { status, preferences } = usePreferences();
  if (Platform.OS !== 'android' || status === 'loading') return null;
  return {
    icon: 'vibrate',
    label: 'Vibration',
    hint: 'A short buzz when you go to the next question.',
    switch: { isOn: preferences.exam.isNextVibrationOn, onToggle: (isOn) => void saveNextVibrationChoice(isOn) },
  };
}
