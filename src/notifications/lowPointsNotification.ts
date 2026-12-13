import * as Notifications from 'expo-notifications';
import { describeLowPointsAlert } from '@/features/notices/noticeWords';
import { LOW_POINTS_CHANNEL, setUpNotificationChannels } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';

// The words are in `noticeWords.ts`, so the Notifications list shows exactly what rang.
export { describeLowPointsAlert };

/** The route data a tap on the alert carries: it opens the Points screen. */
export type LowPointsData = { kind: 'low-points' };

/**
 * Rings the low-points alert now, under `noticeId` (the id of its row in Notifications, so a tap finds the row).
 * True when it was handed to the phone; false when notifications are off. Never throws.
 */
export async function showLowPointsNotification(balanceUnits: number, noticeId: string): Promise<boolean> {
  try {
    if (!(await readNotificationPermission()).isGranted) return false;
    await setUpNotificationChannels();
    const data: LowPointsData = { kind: 'low-points' };
    await Notifications.scheduleNotificationAsync({
      identifier: noticeId,
      content: { ...describeLowPointsAlert(balanceUnits), data },
      trigger: { channelId: LOW_POINTS_CHANNEL },
    });
    return true;
  } catch (error) {
    console.warn('[reviewer] low points alert not shown', error);
    return false;
  }
}
