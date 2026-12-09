import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { fetchMe } from '@/api/auth';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { usePoints } from '@/state/PointsProvider';
import type { AdStatusPhase } from './useAdStatus';

/**
 * The Points tab's read while Earn points is switched off: the balance and the
 * sendable amount from /me, so the ad status is never asked for. Same shape as
 * `useAdStatus` where the tab uses it (`status` is always null), so the cached
 * numbers keep showing and a failed read never blanks them.
 */
export function usePointsBalanceRead() {
  const { applyServerBalance } = usePoints();
  const [phase, setPhase] = useState<AdStatusPhase>('loading');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);

  /** Reads again; the read before it, if still running, is aborted. */
  const read = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const user = await fetchMe(controller.signal);
      if (controller.signal.aborted) return;
      applyServerBalance(user.balanceUnits, user.sendableUnits);
      setPhase('ready');
    } catch (error) {
      if (controller.signal.aborted || isRequestCancelled(error)) return;
      setPhase(isOfflineError(error) ? 'offline' : 'error');
    }
  }, [applyServerBalance]);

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

  return { status: null, phase, isRefreshing, refresh, reread: read };
}
