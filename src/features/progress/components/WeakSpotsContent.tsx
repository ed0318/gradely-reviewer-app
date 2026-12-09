import React, { useCallback, useState } from 'react';
import { StyleSheet } from 'react-native';
import { Card } from '@/components/Card';
import type { useKeepFoldInView } from '../hooks/useKeepFoldInView';
import { useMostMissedGroups } from '../hooks/useMostMissedGroups';
import type { FoldKey, useWeakSpotsFolds } from '../hooks/useWeakSpotsFolds';
import type { MostMissedQuestion, WeakSpots } from '../weakSpots';
import { formatMissedPreview, formatTopicsPreview, formatTypesPreview } from '../weakSpotsText';
import { MissedTypesSection } from './MissedTypesSection';
import { MostMissedSection } from './MostMissedSection';
import { TopicTrendRow } from './TopicTrendRow';
import { TopicTrendsSection } from './TopicTrendsSection';
import { WeakSpotsFold } from './WeakSpotsFold';
import { WeakSpotsGoalsLink } from './WeakSpotsGoalsLink';
import { WeakSpotsSummary } from './WeakSpotsSummary';

type Props = {
  weakSpots: WeakSpots;
  /** The chosen topic's title; null at All topics. */
  topicTitle: string | null;
  /** Held by the view, so the open folds survive the skeleton of a filter change. */
  folds: ReturnType<typeof useWeakSpotsFolds>;
  /** The view's scroll helpers: where each fold is, and going back to its header on a page turn. */
  scroll: Pick<ReturnType<typeof useKeepFoldInView>, 'onFoldLayout' | 'keepFoldInView'>;
  busyKey: string | null;
  isRetakeBusy: boolean;
  onRetake: (question: MostMissedQuestion) => void;
};

/**
 * What fills the view's scroll under the scope row: the summary, then three folded sections. A section with nothing in it is left out, never
 * drawn empty. With a topic chosen the Topics fold is one plain card (one topic has no "weakest first") and the
 * summary leaves out its weakest-topic fact.
 */
export function WeakSpotsContent({ weakSpots, topicTitle, folds, scroll, busyKey, isRetakeBusy, onRetake }: Props) {
  const { topics, types, mostMissed } = weakSpots;
  // Read once when the view opens: dates only need to know which year it is.
  const [now] = useState(() => Date.now());
  const { openFolds, pageIndexes, setFoldOpen, setPageIndex } = folds;
  const isOneTopic = topicTitle !== null;
  const { onFoldLayout, keepFoldInView } = scroll;
  const { shownGroups, paging, examCount, firstGroup } = useMostMissedGroups(mostMissed, pageIndexes.missed);

  const changePage = useCallback(
    (key: FoldKey, pageIndex: number) => {
      setPageIndex(key, pageIndex);
      keepFoldInView(key);
    },
    [setPageIndex, keepFoldInView],
  );
  const changeTopicsPage = useCallback((pageIndex: number) => changePage('topics', pageIndex), [changePage]);
  const changeTypesPage = useCallback((pageIndex: number) => changePage('types', pageIndex), [changePage]);
  const changeMissedPage = useCallback((pageIndex: number) => changePage('missed', pageIndex), [changePage]);
  const fold = { onToggle: setFoldOpen, onLayoutTop: onFoldLayout };

  return (
    <>
      {types.length > 0 && firstGroup !== undefined && (
        <WeakSpotsSummary weakestTopic={isOneTopic ? undefined : topics[0]} worstType={types[0]} retakeGroup={firstGroup} busyKey={busyKey} isRetakeBusy={isRetakeBusy} onRetake={onRetake} now={now} />
      )}
      {isOneTopic && topics.length > 0 && (
        <Card style={styles.topicCard}>
          <TopicTrendRow trend={topics[0]} />
        </Card>
      )}
      {!isOneTopic && topics.length > 0 && (
        <WeakSpotsFold foldKey="topics" title="Topics" preview={formatTopicsPreview(topics.length)} isOpen={openFolds.topics} {...fold}>
          <TopicTrendsSection topics={topics} pageIndex={pageIndexes.topics} onPageChange={changeTopicsPage} />
        </WeakSpotsFold>
      )}
      {types.length > 0 && (
        <WeakSpotsFold foldKey="types" title="Question types" preview={formatTypesPreview(types.length)} isOpen={openFolds.types} {...fold}>
          <MissedTypesSection types={types} pageIndex={pageIndexes.types} onPageChange={changeTypesPage} />
        </WeakSpotsFold>
      )}
      {mostMissed.length > 0 && (
        <WeakSpotsFold foldKey="missed" title="Most missed" preview={formatMissedPreview(mostMissed.length, examCount)} isOpen={openFolds.missed} {...fold}>
          <MostMissedSection groups={shownGroups} paging={paging} onPageChange={changeMissedPage} busyKey={busyKey} isRetakeBusy={isRetakeBusy} onRetake={onRetake} now={now} />
        </WeakSpotsFold>
      )}
      <WeakSpotsGoalsLink />
    </>
  );
}

const styles = StyleSheet.create({
  topicCard: { marginBottom: 10 },
});
