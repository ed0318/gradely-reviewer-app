import { useRef, useState } from 'react';
import { Linking } from 'react-native';
import { queueWrite } from '@/db/client';
import { saveLowPointsAlertSettings } from '@/db/repositories/account';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { useLocalQuery } from '@/lib/query';
import { isNotificationAllowed } from '@/notifications/isNotificationAllowed';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { LOW_POINTS_ALERT_KEY, readLowPointsAlert, showLowPointsAlert } from '../lowPointsQueries';

/**
 * The low-points alert's switch and threshold, as the query `['settings', 'lowPointsAlert']`. The threshold is
 * typed in whole points and stored as units. The alert itself rings after a charge (`../actions.ts`).
 * Read each time Settings comes to the front, not only when it opens: a restore from the Backup screen on top
 * of it brings back the backup's setting. A change made here goes straight into the query, with no read.
 *
 * The alert is a notification, so turning it On asks the phone first and saves On only when notifications are
 * allowed; if the phone says no (or will not ask again, or cannot be read) nothing is saved, the switch stays Off
 * and `isBlocked` says why. Turning it Off saves at once, with no prompt, and clears `isBlocked`.
 */
export function useLowPointsAlert() {
  const { data } = useLocalQuery({ queryKey: LOW_POINTS_ALERT_KEY, queryFn: readLowPointsAlert, rereadOnFocus: 'always' });
  const isOn = data?.isOn ?? true;
  const thresholdText = data?.thresholdText ?? '';
  const isMountedRef = useIsMountedRef();
  const [isBlocked, setIsBlocked] = useState(false);
  // One prompt at a time: a second tap while the phone's prompt is open does nothing.
  const isAskingRef = useRef(false);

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
    isBlocked,
    toggle: (nextIsOn: boolean) => {
      if (isAskingRef.current) return;
      if (!nextIsOn) {
        setIsBlocked(false);
        saveAndShow(false, thresholdText);
        return;
      }
      isAskingRef.current = true;
      void isNotificationAllowed()
        .then((isAllowed) => {
          // The answer is saved even if Settings has closed (it sets no screen state); only the screen's own note waits for it to be open.
          if (isAllowed) saveAndShow(true, thresholdText);
          if (isMountedRef.current) setIsBlocked(!isAllowed);
        })
        .finally(() => {
          isAskingRef.current = false;
        });
    },
    openPhoneSettings: () => void Linking.openSettings().catch((error: unknown) => console.warn('[reviewer] settings not opened', error)),
    /** From the editor dialog: whole points, typed. */
    saveThresholdText: (value: string) => {
      const digits = value.replace(/\D/g, '').slice(0, 4) || '0';
      saveAndShow(isOn, digits);
    },
  };
}
