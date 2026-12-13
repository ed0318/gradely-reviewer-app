import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

/** The keys of the Notifications reads. The key is everything that decides the answer. */
export const noticesQueryKeys = {
  /** The rows that have rung, for one search ('' for all of them). */
  list: (search: string) => [QUERY_ROOTS.notices, 'list', search] as const satisfies QueryKey,
  /** Every list, whatever its search: what an update in place walks. */
  anyList: [QUERY_ROOTS.notices, 'list'] as const satisfies QueryKey,
  /** The bell's count. */
  count: [QUERY_ROOTS.notices, 'count'] as const satisfies QueryKey,
};
