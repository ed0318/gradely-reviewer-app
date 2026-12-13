import { useEffect } from 'react';
import { AppState } from 'react-native';
import { reconcileExamReminders, retryPendingCharges } from '../actions';
import { setUpNotificationChannels } from '@/notifications/notificationChannels';
import { showNotificationsWhileOpen } from '@/notifications/notificationHandler';
import { reconcileStudyReminder } from '@/notifications/studyReminder';
import { onSkewChanged } from '@/lib/serverClock';
import { usePoints } from '@/state/PointsProvider';

const FIRST_RUN_DELAY_MS = 1200;

/**
 * What the exams need from the app each time it opens or comes back to the
 * front, once signed in: settle any charge left `charging` (same key, so never
 * charged twice), make sure every scheduled exam's reminder and the daily study
 * reminder are on the phone, and again when the phone's clock is seen to move. (Taps on reminders are handled by `NoticesHost`.) The first run waits a moment, so
 * it never competes with the first paint.
 */
export function useExamHousekeeping(): void {
  const { applyServerBalance } = usePoints();

  useEffect(() => {
    showNotificationsWhileOpen();
    void setUpNotificationChannels();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    let isRunning = false;
    // A trigger that comes while a run is going (a clock change, the app returning) asks for one more run after it.
    let isRunAgainWanted = false;
    const run = () => {
      if (isRunning) {
        isRunAgainWanted = true;
        return;
      }
      isRunning = true;
      isRunAgainWanted = false;
      void (async () => {
        await retryPendingCharges({ onBalance: applyServerBalance, signal: controller.signal });
        await reconcileExamReminders();
        await reconcileStudyReminder();
      })()
        .catch((error: unknown) => console.warn('[reviewer] exam housekeeping failed', error))
        .finally(() => {
          isRunning = false;
          if (isRunAgainWanted && !controller.signal.aborted) run();
        });
    };
    const firstRun = setTimeout(run, FIRST_RUN_DELAY_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') run();
    });
    // The phone's clock moved against the server's: reminders already set ring at the wrong real time, so set them again.
    const offSkewChanged = onSkewChanged(run);
    return () => {
      clearTimeout(firstRun);
      controller.abort();
      subscription.remove();
      offSkewChanged();
    };
  }, [applyServerBalance]);
}
