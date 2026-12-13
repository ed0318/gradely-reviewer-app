import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { color } from '@/theme/theme';
import { launchUpdateDecision, settleLaunchPhone, UNDECIDED_LAUNCH_PHONE } from './otaLaunchRule';

/**
 * Over-the-air updates: new JavaScript for this same store build. Ported from
 * gradely-app, with the same rules.
 *
 * expo-updates checks at every cold start and downloads in the background
 * (`ON_LOAD`, no wait — a launch on a weak signal is never held for it), and
 * the new code runs at the next cold start. Someone who leaves Reviewer in the
 * background for days would never get one, so two more things happen here:
 *
 *  - Coming back to the app asks again, at most hourly, and downloads what it finds.
 *    There is no timer: a check runs on load and on return to the foreground only.
 *  - A downloaded update is never put in silently while the app is open. The
 *    person is asked to restart, and has to: `OtaUpdateModal` shows over any
 *    of the five tabs until they do. It never shows on a pushed screen, so an
 *    exam being taken, a points send, a backup or a restore is never cut off;
 *    it shows on the next tab.
 *
 * An empty phone on the code built into the store build is different: a fresh
 * install, or one whose app data was cleared, which also deletes the update it
 * had downloaded. The launch's own check then finds the newest update and
 * downloads it, and asking someone who has just opened the app for the first
 * time to restart made no sense. So there the splash waits a little for that
 * check (`useLaunchUpdateHold`) and an update that arrives in time is put in
 * behind it; one that arrives later is put in quietly on the first tab, never
 * asked for (`isFreshPhoneLaunch`). Reviewer has no gradebook to tell an empty
 * phone by: signed out, with the version check passed, is what counts. A phone
 * with an account on it never waits and is always asked, built-in code or not.
 *
 * Only the built-in code of a store build carries this, so it reaches a cleared
 * phone from the first store build made with it; an OTA cannot.
 *
 * Nothing at all in a development build: expo-updates refuses there. A build
 * without its native half (an older development client) cannot even import
 * it, so it is required lazily.
 */

/** Coming back asks the update server no more often than this. */
const ASK_EVERY_MS = 60 * 60 * 1000;

/**
 * The longest the splash waits on a built-in launch for the update check and
 * download. Offline, the check fails at once and nothing waits.
 */
const LAUNCH_UPDATE_WAIT_MS = 8000;
/** When this JavaScript started: a restart into an update starts it again. */
const LAUNCHED_AT = Date.now();
/** Set once, when the launch turns out to be an empty phone on built-in code. */
let freshPhoneLaunch = false;

/** This launch is an empty phone (fresh install, cleared data) on the store build's own code. */
export function isFreshPhoneLaunch(): boolean {
  return freshPhoneLaunch;
}

/** The five tabs: list screens, with nothing typed into them that a reload would lose. Every other screen is pushed. */
export const TAB_ROOTS = new Set(['/', '/topics', '/exams', '/progress', '/points']);

type UpdatesModule = typeof import('expo-updates');

function loadUpdates(): UpdatesModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-updates') as UpdatesModule;
  } catch {
    return null;
  }
}

const Updates = loadUpdates();
const enabled = !!Updates && Updates.isEnabled && !__DEV__;

/**
 * Running the code built into the store build, not a downloaded update. Fixed
 * for the life of the JavaScript: restarting into an update makes it false.
 */
export const BUILT_IN_LAUNCH = enabled && !!Updates && Updates.isEmbeddedLaunch;

type LaunchState = { pending: boolean; busy: boolean; settled: boolean };

/** No native module, no hook: settled once at launch, so the hooks a component calls never change. */
const useLaunchState: () => LaunchState = Updates
  ? () => {
      const u = Updates.useUpdates();
      return {
        pending: u.isUpdatePending,
        busy: u.isChecking || u.isDownloading,
        // The launch's check has answered: nothing new, or it failed (offline).
        settled:
          (!!u.lastCheckForUpdateTimeSinceRestart && !u.isUpdateAvailable && !u.isChecking) ||
          !!u.checkError ||
          !!u.downloadError,
      };
    }
  : () => ({ pending: false, busy: false, settled: true });

const usePending = (): boolean => useLaunchState().pending;

/**
 * Puts the downloaded update in now, behind a plain screen in the app's own
 * colour. False when it could not: the caller says so rather than sitting on
 * a button that did nothing.
 */
export async function restartIntoUpdate(): Promise<boolean> {
  if (!enabled || !Updates) return false;
  try {
    await Updates.reloadAsync({ reloadScreenOptions: { backgroundColor: color.canvas, fade: true } });
    return true;
  } catch {
    return false;
  }
}

/** Whether an update has downloaded and waits for a restart. False in a development build. */
export function useOtaReady(): boolean {
  // The hook itself is safe in a development build; it just never reports one.
  const pending = usePending();
  return enabled && pending;
}

/**
 * True while the splash should stay up for the launch's update: an empty
 * phone on built-in code, the check or its download still going, for at most
 * `LAUNCH_UPDATE_WAIT_MS` from launch. An update that downloads in that time
 * is put in at once, behind the splash, and the hold lasts through the
 * restart. Always false on any other launch.
 *
 * `emptyPhone` is null until the root layout knows (session and version
 * check read back); the splash is up for that anyway.
 */
export function useLaunchUpdateHold(emptyPhone: boolean | null): boolean {
  const { pending, busy, settled } = useLaunchState();
  // Decided once, on the first answer: signing out and in again later does not make this launch an empty phone.
  const [launchPhone, setLaunchPhone] = useState(UNDECIDED_LAUNCH_PHONE);
  const settledPhone = settleLaunchPhone(launchPhone, emptyPhone);
  if (settledPhone !== launchPhone) setLaunchPhone(settledPhone);
  const launchEmptyPhone = settledPhone.empty;
  useEffect(() => {
    // Remembered for the modal, which decides long after (on the first tab).
    if (BUILT_IN_LAUNCH && launchEmptyPhone === true) freshPhoneLaunch = true;
  }, [launchEmptyPhone]);
  const [timedOut, setTimedOut] = useState(() => !BUILT_IN_LAUNCH || Date.now() - LAUNCHED_AT >= LAUNCH_UPDATE_WAIT_MS);
  const restarting = useRef(false);

  useEffect(() => {
    if (timedOut) return;
    const timer = setTimeout(() => setTimedOut(true), Math.max(0, LAUNCH_UPDATE_WAIT_MS - (Date.now() - LAUNCHED_AT)));
    return () => clearTimeout(timer);
  }, [timedOut]);

  const { hold, putInNow } = launchUpdateDecision({ builtIn: BUILT_IN_LAUNCH, emptyPhone: launchEmptyPhone, timedOut, pending, busy, settled });
  useEffect(() => {
    if (!putInNow || restarting.current) return;
    restarting.current = true;
    void restartIntoUpdate().then((ok) => {
      // Could not restart: let the app open, and the first tab tries again.
      if (!ok) setTimedOut(true);
    });
  }, [putInNow]);

  return hold;
}

/** Mounted once, in the root layout. */
export function useOtaUpdates(): void {
  const pending = useOtaReady();
  // Read inside the AppState listener, which is set up once.
  const latest = useRef({ pending });
  useEffect(() => {
    latest.current = { pending };
  }, [pending]);

  useEffect(() => {
    if (!enabled || !Updates) return;
    const updates = Updates;
    let askedAt = Date.now(); // the launch's own check
    let fetching = false;

    const sub = AppState.addEventListener('change', (next) => {
      if (next !== 'active') return;
      // A downloaded update waits for the Restart in the modal.
      if (fetching || latest.current.pending || Date.now() - askedAt < ASK_EVERY_MS) return;
      askedAt = Date.now();
      fetching = true;
      // Offline, or the update server is down: try again next time.
      void updates
        .checkForUpdateAsync()
        .then((check) => (check.isAvailable ? updates.fetchUpdateAsync() : null))
        .catch(() => undefined)
        .finally(() => {
          fetching = false;
        });
    });
    return () => sub.remove();
  }, []);
}
