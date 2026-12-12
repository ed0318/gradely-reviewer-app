import type { Pagination } from '@/api/client';
import type { PointTransaction } from '@/api/points';
import type { QueryKey } from '@/lib/query/queryKeys';
import { QUERY_ROOTS } from '@/lib/query/queryRoots';

export type HistorySort = 'newest' | 'oldest';

/** The keys of the Points screens' server reads. The key is everything that decides the answer. */
export const pointsQueryKeys = {
  balance: [QUERY_ROOTS.points, 'balance'] as const satisfies QueryKey,
  products: [QUERY_ROOTS.points, 'products'] as const satisfies QueryKey,
  history: (params: { page: number; sort: HistorySort; search: string }) => [QUERY_ROOTS.points, 'history', params] as const satisfies QueryKey,
};

export type BalanceRead = { checkedAt: number | null };
export type HistoryPage = {
  transactions: PointTransaction[];
  pagination: Pagination | null;
  /** When the page came back, for "3 min ago" style dates in the rows. */
  loadedAt: Date;
};
