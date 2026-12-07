import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { fetchMe } from '@/api/auth';
import { isOfflineError, isRequestCancelled } from '@/api/errors';
import { usePoints } from '@/state/PointsProvider';

export type SendableLoadStatus = 'ready' | 'loading' | 'offline' | 'error';

/**
 * Reads what can be sent when the phone has no number for it (opened offline
 * with nothing cached). It asks once on open, again each time the app comes
 * back to the foreground (the usual moment the phone is online again) and on
 * `retry`. Nothing is asked once a number is held. Each read is aborted when a
 * new one starts or the screen closes.
 */
export function useSendableLoad(sendableUnits: number | null) {
  const { applyServerBalance } = usePoints();
  const [status, setStatus] = useState<SendableLoadStatus>(sendableUnits === null ? 'loading' : 'ready');
  const controllerRef = useRef<AbortController | null>(null);
  const hasNumberRef = useRef(sendableUnits !== null);
  useEffect(() => {
    hasNumberRef.current = sendableUnits !== null;
  });

  const load = useCallback(async () => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    setStatus('loading');
    try {
      const user = await fetchMe(controller.signal);
      if (controller.signal.aborted) return;
      applyServerBalance(user.balanceUnits, user.sendableUnits);
      setStatus('ready');
    } catch (error) {
      if (controller.signal.aborted || isRequestCancelled(error)) return;
      setStatus(isOfflineError(error) ? 'offline' : 'error');
    }
  }, [applyServerBalance]);

  useEffect(() => {
    if (!hasNumberRef.current) void load();
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && !hasNumberRef.current) void load();
    });
    return () => {
      subscription.remove();
      controllerRef.current?.abort();
    };
  }, [load]);

  return { status: sendableUnits === null ? status : 'ready', retry: load };
}
