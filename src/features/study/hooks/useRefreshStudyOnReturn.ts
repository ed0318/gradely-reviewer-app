import { useEffect, useRef } from 'react';
import { invalidateQueries } from '@/lib/query/queryInvalidation';
import type { QueryKey } from '@/lib/query/queryKeys';

/**
 * When the app turns active again (once per change from inactive to active), marks this hook's own study query
 * stale, so a night's rollover shows without navigating. On screen it reads at once; behind another screen it
 * reads when it is in front again. Each study hook marks only its own key: every mounted hook sees the change
 * itself, so none is missed, and no read is asked for twice.
 */
export function useRefreshStudyOnReturn(isAppActive: boolean, queryKey: QueryKey): void {
  const wasActive = useRef(isAppActive);
  useEffect(() => {
    const isReturn = isAppActive && !wasActive.current;
    wasActive.current = isAppActive;
    if (isReturn) invalidateQueries(queryKey);
    // The key is a constant of the caller; only a change of the app's state decides this.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAppActive]);
}
