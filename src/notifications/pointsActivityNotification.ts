import * as Notifications from 'expo-notifications';
import type { NewNotice } from '@/db/records';
import { POINTS_ACTIVITY_CHANNEL, setUpNotificationChannels } from './notificationChannels';
import { readNotificationPermission } from './notificationPermission';

/** The route data a tap on a points update carries: it opens Points history. */
export type PointsActivityData = { kind: 'points-activity' };

/**
 * Rings points updates (received, taken back) once, now. Only when the phone already allows notifications: it
 * never asks. Each rings under its notice's id, so the same update can never ring twice. Never throws.
 */
export async function ringPointsActivity(notices: readonly NewNotice[]): Promise<void> {
  try {
    if (notices.length === 0 || !(await readNotificationPermission()).isGranted) return;
    await setUpNotificationChannels();
    const data: PointsActivityData = { kind: 'points-activity' };
    for (const notice of notices) {
      await Notifications.scheduleNotificationAsync({
        identifier: notice.id,
        content: { title: notice.title, body: notice.body, data },
        trigger: { channelId: POINTS_ACTIVITY_CHANNEL },
      });
    }
  } catch (error) {
    console.warn('[reviewer] points update not shown', error);
  }
}
