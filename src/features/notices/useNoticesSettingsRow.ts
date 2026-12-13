import { useMemo } from 'react';
import { useRouter } from 'expo-router';
import type { SettingRow } from '@/features/account/components/settings/SettingsRows';
import { color } from '@/theme/theme';
import { useNewNoticeCountQuery } from './hooks';
import { describeSettingsNotificationsValue, SETTINGS_NOTIFICATIONS_LABEL } from './noticeWords';

/** Settings' "All notifications" row (gradely-app's): "N new" in the primary colour, "None new" muted. Opens the list. */
export function useNoticesSettingsRow(): { row: SettingRow; newBadge: string | undefined } {
  const router = useRouter();
  const { data: count = 0 } = useNewNoticeCountQuery();
  return useMemo(() => {
    const value = describeSettingsNotificationsValue(count);
    return {
      row: {
        icon: 'inbox',
        label: SETTINGS_NOTIFICATIONS_LABEL,
        value,
        valueColor: count > 0 ? color.primary : color.inkMuted,
        onPress: () => router.push('/notifications'),
      },
      newBadge: count > 0 ? value : undefined,
    };
  }, [count, router]);
}
