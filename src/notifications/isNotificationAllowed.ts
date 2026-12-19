import { readNotificationPermission, requestNotificationPermission } from './notificationPermission';

/**
 * True when the phone lets the app notify, asking first if it still will. A phone that cannot be read or asked
 * counts as no, so a switch that needs notifications never goes On on a guess.
 */
export async function isNotificationAllowed(): Promise<boolean> {
  try {
    const current = await readNotificationPermission();
    if (current.isGranted) return true;
    if (!current.canAsk) return false;
    return (await requestNotificationPermission()).isGranted;
  } catch (error) {
    console.warn('[reviewer] notification permission not asked', error);
    return false;
  }
}
