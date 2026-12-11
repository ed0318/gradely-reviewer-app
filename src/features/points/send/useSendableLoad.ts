import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { useServerQuery } from '@/lib/query';
import { usePoints } from '@/state/PointsProvider';
import { pointsQueryKeys, type BalanceRead } from '../pointsQueryKeys';
import { readServerBalance } from '../queries';

export type SendableLoadStatus = 'ready' | 'loading' | 'offline' | 'error';

/**
 * What can be sent, when the phone has no number for it (opened offline with
 * nothing cached): one `GET /me` on open, again each time the app comes back
 * to the foreground (the usual moment the phone is online again) while no read
 * is out, and on `retry`. Nothing is asked while a number is held, unless
 * `reread` is called: Send uses it after "you can't send that many", so the
 * maximum is current. It shares its key with the Points tab's balance read.
 */
export function useSendableLoad(sendableUnits: number | null) {
  const { applyServerBalance } = usePoints();
  const hasNumberRef = useRef(sendableUnits !== null);
  const isAskedRef = useRef(false);
  const isFetchingRef = useRef(false);

  const query = useServerQuery<BalanceRead>({
    queryKey: pointsQueryKeys.balance,
    queryFn: async (signal) => {
      const isAsked = isAskedRef.current;
      isAskedRef.current = false;
      if (hasNumberRef.current && !isAsked) return { checkedAt: null };
      return readServerBalance(signal, applyServerBalance);
    },
  });
  useEffect(() => {
    hasNumberRef.current = sendableUnits !== null;
    isFetchingRef.current = query.isFetching;
  });

  const { refetch } = query;
  const reread = useCallback(() => {
    isAskedRef.current = true;
    refetch();
  }, [refetch]);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active' && !hasNumberRef.current && !isFetchingRef.current) reread();
    });
    return () => subscription.remove();
  }, [reread]);

  let status: SendableLoadStatus = 'ready';
  if (query.isFetching) status = 'loading';
  else if (query.lastFailure !== null) status = query.lastFailure;
  return { status: sendableUnits === null ? status : 'ready', retry: reread, reread };
}
