import { useEffect } from 'react';
import * as Notifications from 'expo-notifications';
import { announceNoticesChanged } from './noticeLog';

/** A notification arrived while the app is open: the bell and the list read again, so the bell counts it without leaving the screen. */
export function useReceivedNotices(): void {
  useEffect(() => {
    const subscription = Notifications.addNotificationReceivedListener(() => announceNoticesChanged());
    return () => subscription.remove();
  }, []);
}
