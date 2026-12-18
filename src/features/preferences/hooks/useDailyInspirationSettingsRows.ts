import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { requestCurrentQuote } from '@/features/inspiration/currentQuoteRequest';
import { saveInspirationChoice } from '../preferenceActions';
import type { InspirationShowMode } from '../preferenceTypes';
import { usePreferences } from './usePreferences';

const SHOW_MODE_LABELS: Record<InspirationShowMode, string> = { every_open: 'Every time I open the app', once_a_day: 'Once a day' };

const SHOW_MODE_OPTIONS = (Object.keys(SHOW_MODE_LABELS) as InspirationShowMode[]).map((key) => ({
  key,
  label: SHOW_MODE_LABELS[key],
  accessibilityLabel: `Show it, ${SHOW_MODE_LABELS[key]}`,
}));

const isShowMode = (key: string): key is InspirationShowMode => key === 'every_open' || key === 'once_a_day';

/**
 * The Daily inspiration rows of Settings › Notifications: the switch, "Show it" (every open or once a day; only
 * while the switch is on) and "See the current quote" (always). Empty until the preferences file is read.
 */
export function useDailyInspirationSettingsRows(): SettingRow[] {
  const { status, preferences } = usePreferences();
  if (status === 'loading') return [];
  const { isOn, showMode } = preferences.inspiration;
  return [
    {
      icon: 'sparkle',
      label: 'Daily inspiration',
      hint: 'A short quote when you open the app.',
      switch: { isOn, onToggle: (next) => void saveInspirationChoice({ isOn: next }) },
    },
    ...(isOn
      ? [
          {
            icon: 'repeat' as const,
            label: 'Show it',
            hint: 'The quote stays the same for 12 hours, then it changes.',
            segmented: { options: SHOW_MODE_OPTIONS, value: showMode, onChange: (key: string) => isShowMode(key) && void saveInspirationChoice({ showMode: key }) },
          },
        ]
      : []),
    { icon: 'eye', label: 'See the current quote', hint: 'Opens the quote you have now, even with Daily inspiration off.', onPress: requestCurrentQuote },
  ];
}
