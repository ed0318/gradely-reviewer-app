import { describe, expect, it } from 'vitest';
import type { PointPack } from '@/api/purchases';
import { findBestValueStoreProductId } from '../bestValuePack';

const pack = (storeProductId: string, points: number, priceCentavos: number): PointPack => ({ id: points, storeProductId, points, units: points * 4, priceCentavos });

describe('findBestValueStoreProductId', () => {
  it('picks the 375-point pack from the four-pack ladder', () => {
    const packs = [pack('reviewer_points_50', 50, 4_900), pack('reviewer_points_120', 120, 9_900), pack('reviewer_points_200', 200, 14_900), pack('reviewer_points_375', 375, 24_900)];
    expect(findBestValueStoreProductId(packs)).toBe('reviewer_points_375');
  });

  it('follows the data, wherever the cheapest pack sits in the list', () => {
    expect(findBestValueStoreProductId([pack('big', 400, 24_900), pack('small', 50, 4_900), pack('mid', 100, 9_900)])).toBe('big');
    expect(findBestValueStoreProductId([pack('a', 100, 9_900), pack('b', 300, 12_000)])).toBe('b');
  });

  it('keeps the earlier pack on a tie', () => {
    expect(findBestValueStoreProductId([pack('first', 100, 9_900), pack('second', 200, 19_800)])).toBe('first');
  });

  it('marks nothing when there is nothing to compare', () => {
    expect(findBestValueStoreProductId([])).toBeNull();
    expect(findBestValueStoreProductId([pack('only', 50, 4_900)])).toBeNull();
  });
});
