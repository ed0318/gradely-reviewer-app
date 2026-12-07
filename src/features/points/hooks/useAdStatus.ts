import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { fetchAdStatus, type AdStatus } from '@/api/pointAds';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { usePoints } from '@/state/PointsProvider';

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
  const controllerRef = useRef<AbortController | null>(null);
  const hasStatusRef = useRef(false);

  const accept = useCallback(
    (next: AdStatus) => {
      hasStatusRef.current = true;
      setStatus(next);
      setPhase('ready');
      applyServerBalance(next.balanceUnits, next.sendableUnits);
    },
    [applyServerBalance],
  );

  /** Reads again; the read before it, if still running, is aborted. */
  const read = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    if (!hasStatusRef.current) setPhase('loading');
    try {
      const next = await fetchAdStatus(controller.signal);
      if (!controller.signal.aborted) accept(next);
    } catch (error) {
      if (controller.signal.aborted || isRequestCancelled(error)) return;
      setPhase(isOfflineError(error) ? 'offline' : 'error');
    }
  }, [accept]);

  useFocusEffect(
    useCallback(() => {
      void read();
      return () => controllerRef.current?.abort();
    }, [read]),
  );

  // The screen can unmount without losing focus first (a replaced route).
  useEffect(() => () => controllerRef.current?.abort(), []);

  const refresh = useCallback(async () => {
    setIsRefreshing(true);
    await read();
    // Closing the screen aborts the read: nothing is set after it.
    if (!controllerRef.current?.signal.aborted) setIsRefreshing(false);
  }, [read]);

  return { status, phase, isRefreshing, refresh, reread: read, applyStatus: accept };
}
