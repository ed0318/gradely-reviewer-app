import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { saveNextSoundChoice } from '../preferenceActions';
import { usePreferences } from './usePreferences';

/** The Sound on Next switch in Settings › Notifications, after Vibration. Off until turned on. Null until the preferences file is read. */
export function useNextSoundSettingsRow(): SettingRow | null {
  const { status, preferences } = usePreferences();
  if (status === 'loading') return null;
  return {
    icon: 'volumeHigh',
    label: 'Sound on Next',
    hint: 'A soft tick when you go to the next question.',
    switch: { isOn: preferences.exam.isNextSoundOn, onToggle: (isOn) => void saveNextSoundChoice(isOn) },
  };
}
