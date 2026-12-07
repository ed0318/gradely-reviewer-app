import type { PointPack } from '@/api/purchases';
import { formatPesos } from './pointCalculator';

/**
 * The pack with the lowest price, so "From ₱49" always follows the server's
 * pack list and a repricing needs no app change. Null for an empty list.
 * Ties keep the earlier pack.
 */
export function findCheapestPack(packs: readonly PointPack[]): PointPack | null {
  let cheapest: PointPack | null = null;
  for (const pack of packs) if (cheapest === null || pack.priceCentavos < cheapest.priceCentavos) cheapest = pack;
  return cheapest;
}

/** "₱49" for the cheapest pack, or null when there are no packs. */
export function describeCheapestPrice(packs: readonly PointPack[]): string | null {
  const cheapest = findCheapestPack(packs);
  return cheapest ? formatPesos(cheapest.priceCentavos) : null;
}
