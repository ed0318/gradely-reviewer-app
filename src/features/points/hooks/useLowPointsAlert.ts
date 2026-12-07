import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { openDatabase, queueWrite } from '@/db/client';
import { getSettings, saveLowPointsAlertSettings } from '@/db/repositories/account';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { readNotificationPermission, requestNotificationPermission } from '@/notifications/notificationPermission';

/**
 * The low-points alert's switch and threshold. The threshold is typed in whole
 * points and stored as units. The alert itself rings after a charge (`../actions.ts`).
 */
export function useLowPointsAlert() {
  const [isOn, setIsOn] = useState(true);
  const [thresholdText, setThresholdText] = useState('');
  const [isLoaded, setIsLoaded] = useState(false);

  // Read each time Settings comes to the front, not only when it opens: a restore
  // from the Backup screen on top of it brings back the backup's setting.
  useFocusEffect(
    useCallback(() => {
      let isMounted = true;
      void openDatabase()
        .then(getSettings)
        .then((settings) => {
          if (!isMounted) return;
          setIsOn(settings.lowPointsAlertOn);
          setThresholdText(String(Math.floor(settings.lowPointsThresholdUnits / UNITS_PER_POINT)));
          setIsLoaded(true);
        })
        .catch((error: unknown) => console.warn('[reviewer] alert settings unreadable', error));
      return () => {
        isMounted = false;
      };
    }, []),
  );

  const persist = (nextIsOn: boolean, nextThresholdText: string) => {
    const points = Number.parseInt(nextThresholdText, 10);
    if (!Number.isFinite(points) || points < 0) return;
    void queueWrite((database) =>
      saveLowPointsAlertSettings(database, {
        lowPointsAlertOn: nextIsOn,
        lowPointsThresholdUnits: points * UNITS_PER_POINT,
      }),
    ).catch((error: unknown) => console.warn('[reviewer] alert settings not saved', error));
  };

  return {
    isLoaded,
    isOn,
    thresholdText,
    toggle: (nextIsOn: boolean) => {
      setIsOn(nextIsOn);
      persist(nextIsOn, thresholdText);
      // The alert is a notification, so the phone's own prompt comes now, as it is turned on.
      if (nextIsOn) {
        void readNotificationPermission()
          .then((permission) => (permission.canAsk ? requestNotificationPermission() : undefined))
          .catch((error: unknown) => console.warn('[reviewer] notification permission not asked', error));
      }
    },
    /** From the editor dialog: whole points, typed. */
    saveThresholdText: (value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, 4) || '0';
      setThresholdText(digits);
      persist(isOn, digits);
    },
  };
}
