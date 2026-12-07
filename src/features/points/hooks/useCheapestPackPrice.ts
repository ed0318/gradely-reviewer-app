import { useEffect, useState } from 'react';
import { isRequestCancelled } from '@/api/errors';
import { listProducts } from '@/api/purchases';
import { describeCheapestPrice } from '../cheapestPack';

/** The last price read, kept for the session so a screen opened offline can still say "From ₱49". */
let lastKnownPrice: string | null = null;

/**
 * "₱49": the price of the cheapest point pack, read from the server's pack
 * list. Null until it is known; a failed read leaves it null (or the last
 * known price) and the words around it simply leave the price out.
 */
export function useCheapestPackPrice(): string | null {
  const [price, setPrice] = useState<string | null>(lastKnownPrice);

  useEffect(() => {
    const controller = new AbortController();
    listProducts(controller.signal)
      .then((packs) => {
        const next = describeCheapestPrice(packs);
        if (next === null || controller.signal.aborted) return;
        lastKnownPrice = next;
        setPrice(next);
      })
      .catch((error: unknown) => {
        if (!isRequestCancelled(error)) console.warn('[reviewer] pack prices not read', error);
      });
    return () => controller.abort();
  }, []);

  return price;
}
