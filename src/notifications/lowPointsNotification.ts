import * as Notifications from 'expo-notifications';
import { formatPoints, UNITS_PER_EXAM_ITEM } from '@/lib/pointUnits';
import { LOW_POINTS_CHANNEL, setUpNotificationChannels } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';

/** Rings the low-points alert now. True when it was handed to the phone; false when notifications are off. Never throws. */
export async function showLowPointsNotification(balanceUnits: number): Promise<boolean> {
  try {
    if (!(await readNotificationPermission()).isGranted) return false;
    await setUpNotificationChannels();
    await Notifications.scheduleNotificationAsync({
      content: { title: 'Running low on points', body: `You have ${formatPoints(balanceUnits)} points left. 1 exam item costs ${formatPoints(UNITS_PER_EXAM_ITEM)} point.` },
      trigger: { channelId: LOW_POINTS_CHANNEL },
    });
    return true;
  } catch (error) {
    console.warn('[reviewer] low points alert not shown', error);
    return false;
  }
}
