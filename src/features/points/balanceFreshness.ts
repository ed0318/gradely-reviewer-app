/** How long a balance the server reported is trusted when a tab is focused again. */
export const BALANCE_FRESH_MS = 60_000;

/**
 * Whether the Points tab should ask the server for the balance when it comes
 * into focus: only when no server answer has set it yet, or the last one is
 * older than a minute. Pull-to-refresh and Retry always ask.
 */
export function shouldReadBalanceOnFocus(balanceCheckedAt: number | null, now: number): boolean {
  if (balanceCheckedAt === null) return true;
  return now - balanceCheckedAt > BALANCE_FRESH_MS;
}

/**
 * Whether Points history should reload when it is focused again: only when the
 * balance is not what it was when the page loaded (a purchase or a charge
 * happened in between). Opening the screen, paging, sorting and searching load
 * as they always did.
 */
export function hasBalanceChangedSince(balanceWhenLoaded: number | null, balanceNow: number | null): boolean {
  return balanceWhenLoaded !== balanceNow;
}

/** Coming back to the front checks purchases at most this often. */
export const FOREGROUND_CHECK_MIN_GAP_MS = 10 * 60_000;

/**
 * Whether the purchase check runs now: always when the app has just opened (or
 * a new account is on it), otherwise only when the last check is ten minutes old.
 */
export function shouldCheckPurchases(lastCheckAt: number, now: number, isColdStart: boolean): boolean {
  return isColdStart || now - lastCheckAt >= FOREGROUND_CHECK_MIN_GAP_MS;
}
