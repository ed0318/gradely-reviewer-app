import type { PointPack } from '@/api/purchases';
import { useServerQuery } from '@/lib/query';
import { describeCheapestPrice } from '../cheapestPack';
import { loadProducts, readCachedProducts } from '../productsCache';
import { pointsQueryKeys } from '../pointsQueryKeys';

const readKeptPacks = () => readCachedProducts() ?? undefined;

/**
 * "₱49": the price of the cheapest point pack, from the session's shared pack
 * list (one read for the whole app session, kept so a screen opened offline
 * can still say "From ₱49"). Null until it is known; a failed read leaves it
 * null and the words around it simply leave the price out.
 */
export function useCheapestPackPrice(): string | null {
  const { data } = useServerQuery<PointPack[]>({ queryKey: pointsQueryKeys.products, queryFn: loadProducts, initialData: readKeptPacks, keptCopy: readKeptPacks });
  return data ? describeCheapestPrice(data) : null;
}
