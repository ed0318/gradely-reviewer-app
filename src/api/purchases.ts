import { requestList, requestResult } from './client';

/** A point pack. Units and the peso price come from the server, never from the app. */
export type PointPack = {
  id: number;
  storeProductId: string;
  points: number;
  units: number;
  priceCentavos: number;
};

type PointPackPayload = { id: number; store_product_id: string; points: number; units: number; price_centavos: number };

export async function listProducts(signal?: AbortSignal): Promise<PointPack[]> {
  const { results } = await requestList<PointPackPayload>('/products', { isPublic: true, signal });
  return results.map((product) => ({
    id: product.id,
    storeProductId: product.store_product_id,
    points: product.points,
    units: product.units,
    priceCentavos: product.price_centavos,
  }));
}

export type PurchaseSync = { addedUnits: number; addedPurchaseCount: number; balanceUnits: number; sendableUnits?: number };

/**
 * After a purchase or restore: the server asks RevenueCat what this account
 * bought and adds anything new, once per store transaction.
 */
export async function refreshPurchases(): Promise<PurchaseSync> {
  const payload = await requestResult<{ credited_units: number; credited_purchase_count: number; balance_units: number; sendable_units?: number }>('/purchases/refresh', {
    method: 'POST',
  });
  return {
    addedUnits: payload.credited_units,
    addedPurchaseCount: payload.credited_purchase_count,
    balanceUnits: payload.balance_units,
    sendableUnits: payload.sendable_units,
  };
}
