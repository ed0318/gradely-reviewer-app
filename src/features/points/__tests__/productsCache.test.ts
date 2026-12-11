import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PointPack } from '@/api/purchases';

vi.mock('@/api/purchases', () => ({ listProducts: vi.fn() }));

const { listProducts } = await import('@/api/purchases');
const { RequestCancelledError, OfflineError } = await import('@/api/errors');
const { clearProductsCache, loadProducts, readCachedProducts } = await import('../productsCache');

const read = vi.mocked(listProducts);
const pack = (id: number, points: number, pesos: number): PointPack => ({ id, storeProductId: `reviewer_points_${points}`, points, units: points * 4, priceCentavos: pesos * 100 });
const PACKS = [pack(1, 50, 49), pack(2, 120, 99)];

beforeEach(() => {
  vi.clearAllMocks();
  clearProductsCache();
});

describe('the session products cache', () => {
  it('AC17: reads the server once however many screens ask, then never again', async () => {
    read.mockResolvedValue(PACKS);
    const [hub, buy, sheet] = await Promise.all([loadProducts(), loadProducts(), loadProducts()]);
    expect(hub).toBe(PACKS);
    expect(buy).toBe(PACKS);
    expect(sheet).toBe(PACKS);
    await loadProducts();
    expect(read).toHaveBeenCalledTimes(1);
    expect(readCachedProducts()).toBe(PACKS);
  });

  it('keeps nothing from a failed read, so the next ask (Retry) goes to the server', async () => {
    read.mockRejectedValueOnce(new OfflineError());
    await expect(loadProducts()).rejects.toBeInstanceOf(OfflineError);
    expect(readCachedProducts()).toBeNull();
    read.mockResolvedValueOnce(PACKS);
    expect(await loadProducts()).toBe(PACKS);
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('does not keep an empty list', async () => {
    read.mockResolvedValueOnce([]);
    expect(await loadProducts()).toEqual([]);
    expect(readCachedProducts()).toBeNull();
    read.mockResolvedValueOnce(PACKS);
    expect(await loadProducts()).toBe(PACKS);
  });

  it('a caller that gives up rejects as cancelled, while the shared read carries on for the others', async () => {
    let answer: (packs: PointPack[]) => void = () => undefined;
    read.mockReturnValue(new Promise<PointPack[]>((resolve) => (answer = resolve)));
    const leaving = new AbortController();
    const staying = loadProducts();
    const gone = loadProducts(leaving.signal);
    leaving.abort();
    await expect(gone).rejects.toBeInstanceOf(RequestCancelledError);
    answer(PACKS);
    expect(await staying).toBe(PACKS);
    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0]).toEqual([]);
  });

  it('an already aborted caller does not wait', async () => {
    read.mockResolvedValue(PACKS);
    const controller = new AbortController();
    controller.abort();
    await expect(loadProducts(controller.signal)).rejects.toBeInstanceOf(RequestCancelledError);
  });
});
