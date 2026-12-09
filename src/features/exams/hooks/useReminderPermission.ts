import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { readNotificationPermission, requestNotificationPermission, type NotificationPermission } from '@/notifications/notificationPermission';
import { useIsAppActive } from '@/state/useIsAppActive';

/**
 * Whether the phone lets the app notify. Asked at the moment it matters (when
 * the student turns on "Schedule it"), after the form has said what the
 * reminder is for, never at launch. It is read again each time the app comes
 * back to the front, so allowing notifications in the phone's Settings clears a
 * "notifications are off" note without leaving the screen.
 */
export function useReminderPermission() {
  const [permission, setPermission] = useState<NotificationPermission | null>(null);
  const isAppActive = useIsAppActive();

  useEffect(() => {
    if (!isAppActive) return undefined;
    let isActive = true;
    void readNotificationPermission()
      .then((read) => {
        if (isActive) setPermission(read);
      })
      .catch((error: unknown) => console.warn('[reviewer] notification permission unreadable', error));
    return () => {
      isActive = false;
    };
  }, [isAppActive]);

  /** Shows the phone's prompt when it still will. Resolves to the answer, or null when the phone could not be asked. */
  const ask = useCallback(async (): Promise<NotificationPermission | null> => {
    try {
      const answer = await requestNotificationPermission();
      setPermission(answer);
      return answer;
    } catch (error) {
      console.warn('[reviewer] notification permission not asked', error);
      return null;
    }
  }, []);

  const openPhoneSettings = useCallback(() => void Linking.openSettings().catch((error: unknown) => console.warn('[reviewer] settings not opened', error)), []);

  return { permission, ask, openPhoneSettings };
}
