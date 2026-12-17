import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { saveInspirationChoice } from '../preferenceActions';
import { usePreferences } from './usePreferences';

/** The Daily inspiration switch, shown in Settings › Notifications (Ed 18 Dec). Null until the preferences file is read. */
export function useDailyInspirationSettingsRow(): SettingRow | null {
  const { status, preferences } = usePreferences();
  if (status === 'loading') return null;
  return {
    icon: 'sparkle',
    label: 'Daily inspiration',
    hint: 'A short quote the first time you open the app each day.',
    switch: { isOn: preferences.inspiration.isOn, onToggle: (isOn) => void saveInspirationChoice({ isOn }) },
  };
}
