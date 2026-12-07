import type { PointPack } from '@/api/purchases';

/**
 * The pack with the lowest price per point, so the "Best value" tag always
 * follows the server's pack list and a repricing needs no app change.
 *
 * Prices are compared by cross-multiplication (`price_a × units_b < price_b × units_a`),
 * never by dividing, so no rounding can pick the wrong pack. Ties keep the
 * earlier pack in the list. With fewer than two packs there is nothing to compare, so null.
 */
export function findBestValueStoreProductId(packs: readonly PointPack[]): string | null {
  if (packs.length < 2) return null;
  let best = packs[0];
  for (const pack of packs.slice(1)) {
    if (pack.priceCentavos * best.units < best.priceCentavos * pack.units) best = pack;
  }
  return best.storeProductId;
}
