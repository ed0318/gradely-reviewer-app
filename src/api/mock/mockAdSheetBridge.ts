/**
 * DEV ONLY: the line between the dummy ad gateway (which has no screen) and
 * the full-screen fake ad (`DummyAdScreen`). The gateway asks to show an ad,
 * the screen answers once, and with no screen mounted the answer is
 * "unavailable" (which the flow treats as no ad ready).
 *
 * - `earned`: the countdown ended and the ad was closed.
 * - `closed_early`: it was closed before the end.
 * - `unavailable`: no screen could show it.
 */
export type DummyAdResult = 'earned' | 'closed_early' | 'unavailable';

type Pending = { resolve: (result: DummyAdResult) => void };

let pending: Pending | null = null;
let screenCount = 0;
const listeners = new Set<() => void>();

const announce = () => {
  for (const listener of listeners) listener();
};

export function requestDummyAd(): Promise<DummyAdResult> {
  if (screenCount === 0 || pending) return Promise.resolve('unavailable');
  return new Promise<DummyAdResult>((resolve) => {
    pending = { resolve };
    announce();
  });
}

/** The screen's answer. Does nothing when nothing is waiting. */
export function settleDummyAd(result: DummyAdResult): void {
  const current = pending;
  if (!current) return;
  pending = null;
  announce();
  current.resolve(result);
}

export function isDummyAdWaiting(): boolean {
  return pending !== null;
}

export function subscribeToDummyAd(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** A screen is mounted and can show the ad. Returns the remover; the last one to leave settles anything waiting as closed early. */
export function registerDummyAdScreen(): () => void {
  screenCount += 1;
  return () => {
    screenCount -= 1;
    if (screenCount === 0) settleDummyAd('closed_early');
  };
}
