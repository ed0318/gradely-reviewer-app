/**
 * Settings asks the card's host to open the current quote on demand ("See the current quote"). The host is mounted
 * once for the signed-in app and listens; a request with no host listening does nothing.
 */
type Listener = () => void;

const listeners = new Set<Listener>();

/** The host's way to hear requests. Returns the way to stop. */
export function onCurrentQuoteRequested(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function requestCurrentQuote(): void {
  for (const listener of [...listeners]) listener();
}
