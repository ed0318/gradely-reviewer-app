import { RequestCancelledError } from '@/api/errors';
import { listProducts, type PointPack } from '@/api/purchases';

/**
 * The point packs for the whole app session: the first screen that needs them
 * asks the server, every other screen (Points, Buy, the not-enough-points
 * sheet, the "From ₱49" price) shares that one answer. Two screens asking at
 * the same moment share one request. A failed read is not kept, so the next
 * ask (a Retry) goes to the server again; a good one is never read twice.
 */
let lastList: PointPack[] | null = null;
let inFlight: Promise<PointPack[]> | null = null;

/** The packs already read this session, or null before the first good read. */
export function readCachedProducts(): PointPack[] | null {
  return lastList;
}

/**
 * The packs: from the session cache when there, else from the server.
 * `signal` only stops this caller waiting (it rejects as cancelled); the shared
 * request carries on for whoever else is waiting on it.
 */
export function loadProducts(signal?: AbortSignal): Promise<PointPack[]> {
  if (lastList) return Promise.resolve(lastList);
  if (!inFlight) {
    inFlight = listProducts()
      .then((packs) => {
        // An empty list is no answer worth keeping: the next ask goes to the server again.
        if (packs.length > 0) lastList = packs;
        return packs;
      })
      .finally(() => {
        inFlight = null;
      });
  }
  return waitUnlessAborted(inFlight, signal);
}

function waitUnlessAborted<T>(promise: Promise<T>, signal?: AbortSignal): Promise<T> {
  if (!signal) return promise;
  if (signal.aborted) return Promise.reject(new RequestCancelledError());
  return new Promise<T>((resolve, reject) => {
    const onAbort = () => reject(new RequestCancelledError());
    signal.addEventListener('abort', onAbort, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
  });
}

/** Forgets the session's packs. For tests; the app keeps them until it is closed. */
export function clearProductsCache(): void {
  lastList = null;
  inFlight = null;
}
