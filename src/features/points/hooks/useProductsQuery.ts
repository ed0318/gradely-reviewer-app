import { useCallback, useState } from 'react';
import type { PointPack } from '@/api/purchases';
import { useServerQuery } from '@/lib/query';
import { loadProducts, readCachedProducts } from '../productsCache';
import { pointsQueryKeys } from '../pointsQueryKeys';
import { retryPhaseAfterAnswer, type RetryPhase } from '../retryPhase';

export type ProductsStatus = 'loading' | 'ready' | 'offline' | 'error';

const NO_PACKS: PointPack[] = [];
const readKeptPacks = () => readCachedProducts() ?? undefined;

/**
 * The point packs for Buy: one `GET /products` for the whole app session
 * (`productsCache.ts` holds the answer, so the Points tab, Buy and the
 * not-enough-points sheet share it). Packs already read show at once, with no
 * request. Opened offline with none, it says so; coming back to the screen
 * with none (or a failure) asks once more, with no retry loop. "Try again"
 * keeps the offline panel up, its button busy, until the answer comes.
 */
export function useProductsQuery() {
  const [retryPhase, setRetryPhase] = useState<RetryPhase>('idle');
  const { data, lastFailure, refetch } = useServerQuery<PointPack[]>({
    queryKey: pointsQueryKeys.products,
    queryFn: loadProducts,
    initialData: readKeptPacks,
    keptCopy: readKeptPacks,
    rereadOnFocus: ({ data: held, lastFailure: failure }) => failure !== null && !held?.length,
    onAnswer: (didSucceed) => setRetryPhase((phase) => retryPhaseAfterAnswer(phase, didSucceed)),
  });

  const retryProducts = useCallback(() => {
    setRetryPhase('retrying');
    refetch();
  }, [refetch]);

  let productsStatus: ProductsStatus = 'ready';
  if (lastFailure !== null) productsStatus = lastFailure;
  else if (data === undefined) productsStatus = 'loading';
  return { products: data ?? NO_PACKS, productsStatus, productsRetryPhase: retryPhase, retryProducts };
}
