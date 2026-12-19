import { useRef, useState } from 'react';
import { useLocalQuery, useWhenChanged } from '@/lib/query';
import { ONBOARDING_SETTINGS_KEY, readLowPointsAlert } from '@/features/points/lowPointsQueries';
import { readNotificationPermission, requestNotificationPermission } from '@/notifications/notificationPermission';
import { useIsMountedRef } from '@/state/useIsMountedRef';

export const DEFAULT_ALERT_POINTS = '20';

/**
 * The alert step's switch and threshold. The switch starts Off on every setup run, whatever the phone has saved:
 * the alert is a notification, so it is turned on by the student, and turning it on is when the phone's own prompt
 * comes. It goes On only once notifications are allowed; if the phone says no (or will not ask again), it stays Off
 * and `isNotificationsBlocked` says why. The threshold starts from the phone's saved one, read once, and is never
 * overwritten after that, so nothing typed is lost.
 */
export function useOnboardingAlert() {
  const isMountedRef = useIsMountedRef();
  const [isAlertOn, setIsAlertOn] = useState(false);
  const [alertPointsText, setAlertPointsText] = useState(DEFAULT_ALERT_POINTS);
  const [isNotificationsBlocked, setIsNotificationsBlocked] = useState(false);
  // One prompt at a time: a second tap while the phone's prompt is open does nothing.
  const isAskingRef = useRef(false);

  const { data: savedAlert } = useLocalQuery({ queryKey: ONBOARDING_SETTINGS_KEY, queryFn: readLowPointsAlert });
  useWhenChanged([savedAlert !== undefined], () => {
    if (savedAlert) setAlertPointsText(savedAlert.thresholdText);
  });

  /** True when the phone lets the app notify, asking first if it still will. A phone that cannot be read or asked counts as no. */
  const isNotificationAllowed = async (): Promise<boolean> => {
    try {
      const current = await readNotificationPermission();
      if (current.isGranted) return true;
      if (!current.canAsk) return false;
      return (await requestNotificationPermission()).isGranted;
    } catch (error) {
      console.warn('[reviewer] notification permission not asked', error);
      return false;
    }
  };

  const toggleAlert = async () => {
    if (isAskingRef.current) return;
    if (isAlertOn) {
      setIsAlertOn(false);
      setIsNotificationsBlocked(false);
      return;
    }
    isAskingRef.current = true;
    try {
      const isAllowed = await isNotificationAllowed();
      if (!isMountedRef.current) return;
      setIsAlertOn(isAllowed);
      setIsNotificationsBlocked(!isAllowed);
    } finally {
      isAskingRef.current = false;
    }
  };

  return {
    isAlertOn,
    isNotificationsBlocked,
    toggleAlert: () => void toggleAlert(),
    alertPointsText,
    setAlertPointsText: (value: string) => setAlertPointsText(value.replace(/\D/g, '').slice(0, 4)),
  };
}
