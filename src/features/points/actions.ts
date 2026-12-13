import { getPointStore, type PointStore } from '@/api/pointStore';
import { StoreError } from '@/api/errors';
import { refreshPurchases, type PointPack, type PurchaseSync } from '@/api/purchases';
import { logAction } from '@/devLog/actionLog';
import { openDatabase, queueWrite } from '@/db/client';
import { getSettings, saveLowPointsAlerted } from '@/db/repositories/account';
import { describeLowPointsNotice } from '@/features/notices/noticePlan';
import { writeNotices } from '@/features/notices/noticeLog';
import { createId } from '@/lib/ids';
import { UNITS_PER_POINT } from '@/lib/pointUnits';
import { showLowPointsNotification } from '@/notifications/lowPointsNotification';
import { shouldCheckPurchases } from './balanceFreshness';
import { decideLowPointsAlert } from './lowPointsAlert';
import { runPurchase, settlePurchases, type PurchaseOutcome } from './purchaseFlow';
import { serverNow } from '@/lib/serverClock';

/**
 * Called with the balance the server reported after a charge (or a purchase).
 * Rings the alert once when the balance has just gone below the student's
 * number, and re-arms it when the balance is back above. If the phone will not
 * show notifications the alert is not marked as sent, so it can still ring later.
 */
export async function checkLowPoints(balanceUnits: number): Promise<void> {
  const settings = await getSettings(await openDatabase());
  const decision = decideLowPointsAlert(
    { isAlertOn: settings.lowPointsAlertOn, thresholdUnits: settings.lowPointsThresholdUnits, isAlerted: settings.lowPointsAlerted },
    balanceUnits,
  );
  if (decision === 'rearm') {
    await queueWrite((database) => saveLowPointsAlerted(database, false));
  } else if (decision === 'send') {
    const noticeId = `low-points:${createId()}`;
    const wasShown = await showLowPointsNotification(balanceUnits, noticeId);
    if (wasShown) {
      await queueWrite((database) => saveLowPointsAlerted(database, true));
      // The list shows what rang: one row, with the same words, and nothing when the alert did not ring.
      await writeNotices([describeLowPointsNotice(noticeId, balanceUnits, serverNow())]).catch((error: unknown) => console.warn('[reviewer] low points alert not logged', error));
    }
  }
}

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    }
    signal?.addEventListener('abort', done);
  });

type BalanceHandlers = { onBalance: (balanceUnits: number, sendableUnits?: number) => void };

function buildPorts(store: PointStore | null, onBalance: (balanceUnits: number, sendableUnits?: number) => void, accountId: string) {
  return {
    buyInStore: async (product: PointPack) => {
      if (!store) throw new StoreError('Buying points is not available in this version yet.');
      return store.purchase(product, accountId);
    },
    refresh: refreshPurchases,
    resendReceipts: () => store?.resendReceipts() ?? Promise.resolve(),
    applyBalance: onBalance,
    afterAdded: (balanceUnits: number) => {
      void checkLowPoints(balanceUnits).catch((error: unknown) => console.warn('[reviewer] low points check failed', error));
    },
    wait,
  };
}

/**
 * Buys a pack: the store takes the payment, then the server is asked (with a
 * few retries) until it shows the points. The balance comes from the server's
 * answers, and the low-points alert is re-checked once points arrive.
 */
export function buyPointPack(product: PointPack, accountId: string, handlers: BalanceHandlers & { signal?: AbortSignal }): Promise<PurchaseOutcome> {
  logAction('Points › Buy pack', { points: product.units / UNITS_PER_POINT });
  return runPurchase(product, buildPorts(getPointStore(), handlers.onBalance, accountId), handlers.signal);
}

/** "Check again" and the check at app open: the server looks for purchases it has not added yet. */
export function settleStorePurchases(accountId: string, handlers: BalanceHandlers): Promise<PurchaseSync | null> {
  return settlePurchases(buildPorts(getPointStore(), handlers.onBalance, accountId));
}

/** "Check again" after a purchase that had not arrived: the receipts go to the server's source once more first. */
export async function recheckStorePurchases(accountId: string, handlers: BalanceHandlers): Promise<PurchaseSync | null> {
  logAction('Points › Restore purchases');
  await getPointStore()?.resendReceipts();
  return settleStorePurchases(accountId, handlers);
}

let lastOpenCheckAt = 0;

/**
 * Points a purchase an earlier run never confirmed (the app was killed
 * mid-purchase), and refreshes the balance. Runs every time the app opens, and
 * when it comes back to the front at most once in ten minutes (the server asks
 * RevenueCat each time, and has a rate limit). Does nothing when this build has no store.
 */
export async function checkPurchasesOnOpen(accountId: string, handlers: BalanceHandlers, options: { isColdStart?: boolean; now?: number } = {}): Promise<void> {
  const now = options.now ?? serverNow();
  if (!getPointStore() || !shouldCheckPurchases(lastOpenCheckAt, now, options.isColdStart ?? false)) return;
  lastOpenCheckAt = now;
  await settleStorePurchases(accountId, handlers);
}

/** Tells the store who is signed in, so a purchase is attributed to the right account. */
export function syncStoreAccount(accountId: string): Promise<void> {
  return getPointStore()?.syncUser(accountId) ?? Promise.resolve();
}
