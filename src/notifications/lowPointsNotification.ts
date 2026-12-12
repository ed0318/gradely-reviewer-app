import * as Notifications from 'expo-notifications';
import { BELOW_ZERO_ALERT_BODY, BELOW_ZERO_ALERT_TITLE, isBalanceBelowZero } from '@/features/points/refundWords';
import { formatPointsWithUnit, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { LOW_POINTS_CHANNEL, setUpNotificationChannels } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';

/** The alert's words: "You have 5 points left" while there are points, a plain below-zero line after a refund (no "−30 points left"). */
export function describeLowPointsAlert(balanceUnits: number): { title: string; body: string } {
  if (isBalanceBelowZero(balanceUnits)) return { title: BELOW_ZERO_ALERT_TITLE, body: BELOW_ZERO_ALERT_BODY };
  return { title: 'Running low on points', body: `You have ${formatPointsWithUnit(balanceUnits)} left. 1 exam item costs ${formatPointsWithUnit(UNITS_PER_EXAM_ITEM)}.` };
}

/** Rings the low-points alert now. True when it was handed to the phone; false when notifications are off. Never throws. */
export async function showLowPointsNotification(balanceUnits: number): Promise<boolean> {
  try {
    if (!(await readNotificationPermission()).isGranted) return false;
    await setUpNotificationChannels();
    await Notifications.scheduleNotificationAsync({
      content: describeLowPointsAlert(balanceUnits),
      trigger: { channelId: LOW_POINTS_CHANNEL },
    });
    return true;
  } catch (error) {
    console.warn('[reviewer] low points alert not shown', error);
    return false;
  }
}
