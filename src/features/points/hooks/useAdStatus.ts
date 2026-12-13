import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { fetchAdStatus, type AdStatus } from '@/api/pointAds';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { usePoints } from '@/state/PointsProvider';
import { retryPhaseAfterAnswer, type RetryPhase } from '../retryPhase';
import { msUntilSlotFrees } from '../slotTimer';
import { serverNow } from '@/lib/serverClock';

export type AdStatusPhase = 'loading' | 'ready' | 'offline' | 'error';

/**
 * What the server allows for ads right now (and the balance, read with it).
 * Read when the screen is focused and aborted when it loses focus or closes.
 * A status already held stays on screen while a new read runs or fails, so the
 * Points tab never blanks; `phase` says how the latest read went.
 */
export function useAdStatus() {
  const { applyServerBalance } = usePoints();
  const [status, setStatus] = useState<AdStatus | null>(null);
  const [phase, setPhase] = useState<AdStatusPhase>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [retryPhase, setRetryPhase] = useState<RetryPhase>('idle');
  const controllerRef = useRef<AbortController | null>(null);
  const hasStatusRef = useRef(false);

  const accept = useCallback(
    (next: AdStatus) => {
      hasStatusRef.current = true;
      setStatus(next);
      setPhase('ready');
      setRetryPhase((current) => retryPhaseAfterAnswer(current, true));
      applyServerBalance(next.balanceUnits, next.sendableUnits);
    },
    [applyServerBalance],
  );

  /** Reads again; the read before it, if still running, is aborted. */
  const read = useCallback(async (options?: { keepProblemShown?: boolean }) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    // A Try again keeps the offline / error panel up (button busy) instead of dropping to the skeleton.
    if (!hasStatusRef.current && !options?.keepProblemShown) setPhase('loading');
    try {
      const next = await fetchAdStatus(controller.signal);
      if (!controller.signal.aborted) accept(next);
    } catch (error) {
      if (controller.signal.aborted || isRequestCancelled(error)) return;
      setPhase(isOfflineError(error) ? 'offline' : 'error');
      setRetryPhase((current) => retryPhaseAfterAnswer(current, false));
    }
  }, [accept]);

  /** Reads again with no options, for callers that pass it straight on as an event handler. */
  const reread = useCallback(() => read(), [read]);

  const retry = useCallback(async () => {
    setRetryPhase('retrying');
    await read({ keepProblemShown: true });
  }, [read]);

  useFocusEffect(
    useCallback(() => {
      void read();
      return () => controllerRef.current?.abort();
    }, [read]),
  );

  // While every ad in the window is used and the screen is focused, read once more when the next slot frees, so the
  // button comes back on its own. One timer; cleared on blur, on unmount and whenever a new answer arrives. Every read
  // stores a new `status` object, so a read that is still capped re-arms the timer (a phone clock that runs fast
  // would otherwise leave Watch off for good); `msUntilSlotFrees` keeps that from spinning.
  useFocusEffect(
    useCallback(() => {
      const wait = msUntilSlotFrees(status?.adsLeft ?? null, status?.nextSlotAt ?? null, serverNow());
      if (wait === null) return;
      const handle = setTimeout(() => void read(), wait);
      return () => clearTimeout(handle);
    }, [status, read]),
  );

  // The screen can unmount without losing focus first (a replaced route).
  useEffect(() => () => controllerRef.current?.abort(), []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    await read();
    // Closing the screen aborts the read: nothing is set after it.
    if (!controllerRef.current?.signal.aborted) setIsRefreshing(false);
  }, [read]);

  return { status, phase, retryPhase, isRefreshing, refresh, reread, retry, applyStatus: accept };
}
