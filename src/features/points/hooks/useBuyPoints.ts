import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { getPointStore } from '@/api/pointStore';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { listProducts, type PointPack } from '@/api/purchases';
import { useSignedInSession } from '@/state/AccountProvider';
import { usePoints } from '@/state/PointsProvider';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { findBestValueStoreProductId } from '../bestValuePack';
import { retryPhaseAfterAnswer, type RetryPhase } from '../retryPhase';
import { buyPointPack, recheckStorePurchases, settleStorePurchases } from '../actions';
import { cleanItemsText, countItemsInPack, DEFAULT_CALCULATOR_ITEMS, describeItemsAsPoints, parseItemsText, stepItems } from '../pointCalculator';

export type ProductsStatus = 'loading' | 'ready' | 'offline' | 'error';

/** What the screen says about the purchase in hand. */
export type PurchaseView =
  | { kind: 'idle' }
  | { kind: 'working' }
  | { kind: 'added'; addedUnits: number }
  /** Paid; the server has not shown the points yet. Nothing is lost: the next check adds it. */
  | { kind: 'pending'; isChecking: boolean }
  | { kind: 'offline' }
  | { kind: 'failed'; message: string };

/**
 * Buy points (mockup 9): the packs from the server, the chosen one, the
 * items → points calculator, and the purchase itself. The balance only ever
 * changes from the server's answers (`applyServerBalance`).
 */
export function useBuyPoints() {
  const { account } = useSignedInSession();
  const { balanceUnits, applyServerBalance } = usePoints();
  const isMountedRef = useIsMountedRef();
  const [productsStatus, setProductsStatus] = useState<ProductsStatus>('loading');
  const [products, setProducts] = useState<PointPack[]>([]);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [itemsText, setItemsText] = useState(String(DEFAULT_CALCULATOR_ITEMS));
  const [purchase, setPurchase] = useState<PurchaseView>({ kind: 'idle' });
  const [loadKey, setLoadKey] = useState(0);
  const [retryPhase, setRetryPhase] = useState<RetryPhase>('idle');
  const controllerRef = useRef<AbortController | null>(null);
  const balanceAtStartRef = useRef<number | null>(null);
  // A second tap lands before the screen has re-rendered as working: this makes it do nothing. Shared by buying and checking again.
  const isBuyingRef = useRef(false);
  const store = getPointStore();

  useEffect(() => {
    const controller = new AbortController();
    listProducts(controller.signal)
      .then((list) => {
        setProducts(list);
        setPickedId((current) => current ?? (list.find((product) => product.storeProductId === findBestValueStoreProductId(list)) ?? list[0])?.storeProductId ?? null);
        setProductsStatus('ready');
        setRetryPhase((phase) => retryPhaseAfterAnswer(phase, true));
      })
      .catch((error: unknown) => {
        if (isRequestCancelled(error)) return;
        setProductsStatus(isOfflineError(error) ? 'offline' : 'error');
        setRetryPhase((phase) => retryPhaseAfterAnswer(phase, false));
      });
    return () => controller.abort();
  }, [loadKey]);

  // Back on this tab with no packs (it opened offline): ask again.
  // Read through a ref: reacting to the status itself would retry in a loop while the phone stays offline.
  const productsStatusRef = useRef(productsStatus);
  useEffect(() => {
    productsStatusRef.current = productsStatus;
  });
  useFocusEffect(
    useCallback(() => {
      if (productsStatusRef.current === 'offline' || productsStatusRef.current === 'error') setLoadKey((key) => key + 1);
    }, []),
  );

  // A purchase can finish outside this screen (Ask to Buy approved, a payment that was pending): the store says so, and the server is asked.
  const accountId = account.id;
  const isWorkingRef = useRef(false);
  useEffect(() => {
    isWorkingRef.current = purchase.kind === 'working';
  });
  useEffect(() => {
    if (!store) return;
    let isActive = true;
    let removeListener: (() => void) | null = null;
    void store.syncUser(accountId).then(() => {
      if (!isActive) return;
      removeListener = store.subscribeToUpdates(() => {
        if (!isWorkingRef.current) void settleStorePurchases(accountId, { onBalance: applyServerBalance });
      });
    });
    return () => {
      isActive = false;
      removeListener?.();
    };
  }, [store, accountId, applyServerBalance]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const bestValueStoreProductId = useMemo(() => findBestValueStoreProductId(products), [products]);
  const chosen = useMemo(() => products.find((product) => product.storeProductId === pickedId) ?? null, [products, pickedId]);
  const items = parseItemsText(itemsText);

  const buy = useCallback(async () => {
    if (!chosen || isBuyingRef.current) return;
    isBuyingRef.current = true;
    try {
      const controller = new AbortController();
      controllerRef.current = controller;
      balanceAtStartRef.current = balanceUnits;
      setPurchase({ kind: 'working' });
      const outcome = await buyPointPack(chosen, accountId, { onBalance: applyServerBalance, signal: controller.signal });
      if (!isMountedRef.current) return;
      switch (outcome.kind) {
        case 'added':
          setPurchase({ kind: 'added', addedUnits: outcome.addedUnits });
          return;
        case 'pending':
          setPurchase({ kind: 'pending', isChecking: false });
          return;
        case 'cancelled':
          setPurchase({ kind: 'idle' });
          return;
        case 'offline':
          setPurchase({ kind: 'offline' });
          return;
        case 'failed':
          setPurchase({ kind: 'failed', message: outcome.message });
      }
    } finally {
      isBuyingRef.current = false;
    }
  }, [chosen, balanceUnits, accountId, applyServerBalance, isMountedRef]);

  const checkAgain = useCallback(async () => {
    if (isBuyingRef.current) return;
    isBuyingRef.current = true;
    try {
      setPurchase({ kind: 'pending', isChecking: true });
      const sync = await recheckStorePurchases(accountId, { onBalance: applyServerBalance });
      if (!isMountedRef.current) return;
      const before = balanceAtStartRef.current;
      const addedUnits = sync ? Math.max(sync.addedUnits, before === null ? 0 : sync.balanceUnits - before) : 0;
      setPurchase(addedUnits > 0 ? { kind: 'added', addedUnits } : { kind: 'pending', isChecking: false });
    } finally {
      isBuyingRef.current = false;
    }
  }, [accountId, applyServerBalance, isMountedRef]);

  return {
    store,
    productsStatus,
    products,
    chosen,
    bestValueStoreProductId,
    pickedId,
    balanceUnits,
    purchase,
    itemsText,
    items,
    pointsForItems: describeItemsAsPoints(items),
    itemsInChosenPack: chosen ? countItemsInPack(chosen.units) : 0,
    pickProduct: setPickedId,
    changeItemsText: useCallback((text: string) => setItemsText(cleanItemsText(text)), []),
    stepItemsBy: useCallback((direction: 1 | -1) => setItemsText((text) => String(stepItems(parseItemsText(text) || 0, direction))), []),
    /** Try again on the offline / error panel: it stays on screen, its button busy, until the answer comes. */
    productsRetryPhase: retryPhase,
    retryProducts: useCallback(() => {
      setRetryPhase('retrying');
      setLoadKey((key) => key + 1);
    }, []),
    buy,
    checkAgain,
    dismissResult: useCallback(() => setPurchase({ kind: 'idle' }), []),
  };
}
