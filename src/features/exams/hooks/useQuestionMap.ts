import { useCallback, useState } from 'react';

/** Which view of the question list is open: none, every question, or only the flagged ones. */
export type QuestionMapView = 'closed' | 'all' | 'flagged';

/** The question list sheet's open state. The flagged view is only offered when something is flagged. */
export function useQuestionMap(flaggedCount: number) {
  const [view, setView] = useState<QuestionMapView>('closed');
  const openAll = useCallback(() => setView('all'), []);
  const openFlagged = useCallback(() => setView(flaggedCount > 0 ? 'flagged' : 'all'), [flaggedCount]);
  const close = useCallback(() => setView('closed'), []);
  return { view, isOpen: view !== 'closed', isFlaggedOnly: view === 'flagged', openAll, openFlagged, close };
}
