import { openDatabase } from '@/db/client';
import { getSettings } from '@/db/repositories/account';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { updateQueryDataThenRereadAfter } from '@/lib/query/queryInvalidation';
import type { QueryKey } from '@/lib/query/queryKeys';

/** Settings' low-points section. Read on every return to Settings, because a restore from the Backup screen on top of it brings back the backup's setting. */
export const LOW_POINTS_ALERT_KEY: QueryKey = ['settings', 'lowPointsAlert'];
/** The threshold setup keeps when it saves (the alert itself is saved Off). Read once when setup opens. */
export const ONBOARDING_SETTINGS_KEY: QueryKey = ['settings', 'onboarding'];

/** The alert as the screens draw it: the switch, and the threshold in whole points as typed (digits). */
export type LowPointsAlertRead = { isOn: boolean; thresholdText: string };

export async function readLowPointsAlert(): Promise<LowPointsAlertRead> {
  try {
    const settings = await getSettings(await openDatabase());
    return { isOn: settings.lowPointsAlertOn, thresholdText: String(Math.floor(settings.lowPointsThresholdUnits / UNITS_PER_POINT)) };
  } catch (error) {
    console.warn('[reviewer] alert settings unreadable', error);
    throw error;
  }
}

/**
 * A switch or threshold saved in Settings goes into the screen at once: no read. The same object comes back when nothing
 * changed. A read already out refuses it; that query reads again once `written` (the save) has settled.
 */
export function showLowPointsAlert(next: LowPointsAlertRead, written: Promise<unknown> = Promise.resolve()): void {
  updateQueryDataThenRereadAfter<LowPointsAlertRead>(LOW_POINTS_ALERT_KEY, (held) => (held.isOn === next.isOn && held.thresholdText === next.thresholdText ? held : next), written);
}
