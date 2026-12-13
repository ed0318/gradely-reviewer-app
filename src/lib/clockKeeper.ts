import { AppState } from 'react-native';
import { keepTime, loadClockFloor } from './clockRecordStore';
import { checkPhoneClock, onServerAnchored } from './serverClock';

/**
 * Keeps the latest trusted time on the phone for as long as the app runs, so a
 * launch with no signal starts from it rather than from a clock that may have
 * been set back (`serverClock.ts`, `clockRecordStore.ts`).
 *
 * Written when the API answers, when the app leaves the foreground, and at
 * most once a minute while it is open: one small write, no state, no render.
 */

const CHECK_EVERY_MS = 60_000;

/** Starts keeping the time. Returns the way to stop. */
export function startClockKeeper(): () => void {
  void loadClockFloor();
  const offAnchored = onServerAnchored(() => void keepTime(false));
  const timer = setInterval(() => {
    void keepTime(false);
    checkPhoneClock();
  }, CHECK_EVERY_MS);
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') checkPhoneClock();
    // 'inactive' is a pull-down shade or an app switcher, and the app is back in a moment.
    else if (state === 'background') void keepTime(true);
  });
  return () => {
    offAnchored();
    clearInterval(timer);
    appState.remove();
  };
}
