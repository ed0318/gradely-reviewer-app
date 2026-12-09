import { useCallback, useState } from 'react';

/** Questions shown first on Results, and added each time the list is scrolled to its end. */
export const RESULTS_REVEAL_STEP = 10;

type Revealed = { setKey: string; count: number };

/**
 * Shows the first ten of the results' questions and ten more each time the list reaches its end. The
 * questions are already in memory, so nothing is read. A new `setKey` (the list switched between "to
 * review" and "all") starts again at ten; a list that changes in place (an essay marked) keeps what is shown.
 */
export function useResultsReveal<T>(items: readonly T[], setKey: string): { visibleItems: readonly T[]; revealMore: () => void } {
  const [revealed, setRevealed] = useState<Revealed>({ setKey, count: RESULTS_REVEAL_STEP });
  // A switched list forgets what the old one showed, so switching back starts at ten too.
  if (revealed.setKey !== setKey) setRevealed({ setKey, count: RESULTS_REVEAL_STEP });
  const count = revealed.setKey === setKey ? revealed.count : RESULTS_REVEAL_STEP;
  const total = items.length;
  const revealMore = useCallback(() => {
    setRevealed((previous) => {
      const shown = previous.setKey === setKey ? previous.count : RESULTS_REVEAL_STEP;
      return shown >= total ? previous : { setKey, count: shown + RESULTS_REVEAL_STEP };
    });
  }, [setKey, total]);
  return { visibleItems: count >= total ? items : items.slice(0, count), revealMore };
}
