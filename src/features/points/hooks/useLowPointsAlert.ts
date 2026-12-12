import { queueWrite } from '@/db/client';
import { saveLowPointsAlertSettings } from '@/db/repositories/account';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { useLocalQuery } from '@/lib/query';
import { readNotificationPermission, requestNotificationPermission } from '@/notifications/notificationPermission';
import { LOW_POINTS_ALERT_KEY, readLowPointsAlert, showLowPointsAlert } from '../lowPointsQueries';

/**
 * The low-points alert's switch and threshold, as the query `['settings', 'lowPointsAlert']`. The threshold is
 * typed in whole points and stored as units. The alert itself rings after a charge (`../actions.ts`).
 * Read each time Settings comes to the front, not only when it opens: a restore from the Backup screen on top
 * of it brings back the backup's setting. A change made here goes straight into the query, with no read.
 */
export function useLowPointsAlert() {
  const { data } = useLocalQuery({ queryKey: LOW_POINTS_ALERT_KEY, queryFn: readLowPointsAlert, rereadOnFocus: 'always' });
  const isOn = data?.isOn ?? true;
  const thresholdText = data?.thresholdText ?? '';

  /** Saves and shows the change; the screen's own read (if one is out) waits for the write. */
  const saveAndShow = (nextIsOn: boolean, nextThresholdText: string) => {
    const points = Number.parseInt(nextThresholdText, 10);
    if (!Number.isFinite(points) || points < 0) {
      showLowPointsAlert({ isOn: nextIsOn, thresholdText: nextThresholdText });
      return;
    }
    const written = queueWrite((database) =>
      saveLowPointsAlertSettings(database, {
        lowPointsAlertOn: nextIsOn,
        lowPointsThresholdUnits: points * UNITS_PER_POINT,
      }),
    );
    showLowPointsAlert({ isOn: nextIsOn, thresholdText: nextThresholdText }, written);
    written.catch((error: unknown) => console.warn('[reviewer] alert settings not saved', error));
  };

  return {
    isLoaded: data !== undefined,
    isOn,
    thresholdText,
    toggle: (nextIsOn: boolean) => {
      saveAndShow(nextIsOn, thresholdText);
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
      saveAndShow(isOn, digits);
    },
  };
}
