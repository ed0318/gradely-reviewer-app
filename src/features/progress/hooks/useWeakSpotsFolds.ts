import { useCallback, useState } from 'react';

export type FoldKey = 'topics' | 'types' | 'missed';

/** Topics opens by default on Progress (Ed's default Q-3); it is not remembered across restarts. */
const DEFAULT_OPEN: Record<FoldKey, boolean> = { topics: true, types: false, missed: false };
const ALL_ON_FIRST_PAGE: Record<FoldKey, number> = { topics: 0, types: 0, missed: 0 };

/**
 * Which folds are open and which page each shows. Held above the sections so it survives a
 * switch to Exams and back, and a refresh; it resets when the app restarts. A fold that
 * opens again starts on page 1: the reset happens as it opens, because the fold keeps its
 * folded body mounted and changing the page while it closes would make its height jump.
 * A change of topic filter puts every page back on 1 (`resetPages`) and leaves the open folds as they are.
 */
export function useWeakSpotsFolds() {
  const [openFolds, setOpenFolds] = useState(DEFAULT_OPEN);
  const [pageIndexes, setPageIndexes] = useState(ALL_ON_FIRST_PAGE);

  const setFoldOpen = useCallback((key: FoldKey, isOpen: boolean) => {
    setOpenFolds((current) => ({ ...current, [key]: isOpen }));
    if (isOpen) setPageIndexes((current) => ({ ...current, [key]: 0 }));
  }, []);

  const setPageIndex = useCallback((key: FoldKey, pageIndex: number) => {
    setPageIndexes((current) => ({ ...current, [key]: Math.max(0, pageIndex) }));
  }, []);

  const resetPages = useCallback(() => setPageIndexes(ALL_ON_FIRST_PAGE), []);

  return { openFolds, pageIndexes, setFoldOpen, setPageIndex, resetPages };
}
