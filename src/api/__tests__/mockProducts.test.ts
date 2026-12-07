import { describe, expect, it } from 'vitest';
import { findBestValueStoreProductId } from '@/features/points/bestValuePack';
import { MOCK_AD_SETTINGS, MOCK_PRODUCTS } from '../mock/mockState';

describe('the dummy server seed: packs and ads', () => {
  it('lists the four packs at their prices, units always points × 4', () => {
    expect(MOCK_PRODUCTS.map((pack) => [pack.store_product_id, pack.points, pack.price_centavos])).toEqual([
      ['reviewer_points_50', 50, 4_900],
      ['reviewer_points_120', 120, 9_900],
      ['reviewer_points_200', 200, 14_900],
      ['reviewer_points_375', 375, 24_900],
    ]);
    for (const pack of MOCK_PRODUCTS) expect(pack.units).toBe(pack.points * 4);
  });

  it('has the 375-point pack as the best value, from the data alone', () => {
    const packs = MOCK_PRODUCTS.map((pack) => ({ id: pack.id, storeProductId: pack.store_product_id, points: pack.points, units: pack.units, priceCentavos: pack.price_centavos }));
    expect(findBestValueStoreProductId(packs)).toBe('reviewer_points_375');
  });

  it('gives 1 point an ad, 7 ads in each 12-hour window', () => {
    expect(MOCK_AD_SETTINGS).toEqual({ enabled: true, unitsPerAd: 4, adsPerWindow: 7, windowHours: 12 });
  });
});
