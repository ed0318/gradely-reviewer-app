import { useEffect } from 'react';
import { runScheduledBackup } from '../actions';

/** After the first paint and the exam housekeeping's own first run, so the launch backup never competes with either. */
const LAUNCH_RUN_DELAY_MS = 3000;

/**
 * Once per launch, signed in: takes the automatic backup if one is owed (straight
 * to the cloud when it can go), then sends anything still waiting on the phone
 * from a time it was offline. Silent: a failure is tried again at the next
 * launch. There is no background task.
 */
export function useBackupHousekeeping(): void {
  useEffect(() => {
    const launchRun = setTimeout(() => {
      runScheduledBackup().catch((error: unknown) => console.warn('[reviewer] the launch backup did not run', error));
    }, LAUNCH_RUN_DELAY_MS);
    return () => clearTimeout(launchRun);
  }, []);
}
