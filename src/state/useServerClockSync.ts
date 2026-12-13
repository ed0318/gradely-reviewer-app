import { useEffect } from 'react';
import { AppState } from 'react-native';
import { fetchAppVersions } from '@/api/appVersion';
import { startClockKeeper } from '@/lib/clockKeeper';
import { msSinceServerAnswered, onSkewChanged } from '@/lib/serverClock';

/** An answer newer than this is as good as asking again. */
const FRESH_ANSWER_MS = 30_000;

/**
 * Keeps the app's clock the server's for as long as it runs: the time kept on
 * the phone (`clockKeeper.ts`), and a small public read (the same one the
 * required-update check makes) whenever the app returns to the front after
 * a while, or the phone's clock is seen to have moved, so a date changed in
 * Settings is corrected by the server's own answer at once, not at the next
 * screen that happens to ask. Offline it does nothing: the clock then holds
 * on the time kept from the last answer.
 */
export function useServerClockSync(): void {
  useEffect(() => startClockKeeper(), []);

  useEffect(() => {
    const controller = new AbortController();
    let isSyncing = false;
    const syncIfStale = () => {
      // One read at a time: returning to the front fires both this listener and the clock's own check.
      if (isSyncing || msSinceServerAnswered() < FRESH_ANSWER_MS) return;
      isSyncing = true;
      // Failing is fine: offline, or the server is slow. The clock keeps counting on what it had.
      void fetchAppVersions(controller.signal)
        .catch(() => undefined)
        .finally(() => {
          isSyncing = false;
        });
    };
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') syncIfStale();
    });
    const offSkewChanged = onSkewChanged(syncIfStale);
    return () => {
      controller.abort();
      appState.remove();
      offSkewChanged();
    };
  }, []);
}
