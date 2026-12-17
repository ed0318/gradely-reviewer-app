/**
 * Whether the server last answered, seen from the client's own requests: no
 * NetInfo, no polling, no new dependency. The state starts unknown (online).
 * The listeners fire once, on the change from unreachable to answered, so a
 * query that ended offline can read again exactly when the connection is back.
 */
let isLastUnreachable = false;
const reconnectListeners = new Set<() => void>();

const reachabilityListeners = new Set<() => void>();

function notifyReachabilityChanged(): void {
  for (const listener of [...reachabilityListeners]) listener();
}

/** Any response arrived, whatever its status: the server is there. */
export function reportServerAnswered(): void {
  if (!isLastUnreachable) return;
  isLastUnreachable = false;
  notifyReachabilityChanged();
  for (const listener of [...reconnectListeners]) {
    try {
      listener();
    } catch (error) {
      console.warn('[reviewer] a reconnect listener failed', error);
    }
  }
}

/** A request left and no answer came back. */
export function reportServerUnreachable(): void {
  if (isLastUnreachable) return;
  isLastUnreachable = true;
  notifyReachabilityChanged();
}

export function isServerLastUnreachable(): boolean {
  return isLastUnreachable;
}

/** Calls `listener` when the first answer follows an unreachable request. Returns the way to stop. */
export function subscribeToReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

/** Calls `listener` each time the answer changes between reachable and unreachable (for `useSyncExternalStore`). Returns the way to stop. */
export function subscribeToReachability(listener: () => void): () => void {
  reachabilityListeners.add(listener);
  return () => {
    reachabilityListeners.delete(listener);
  };
}
