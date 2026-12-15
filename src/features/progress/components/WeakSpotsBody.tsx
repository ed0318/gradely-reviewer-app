import React from 'react';
import { router } from 'expo-router';
import { Button } from '@/components/Button';
import { PrimaryPill } from '@/components/PrimaryPill';
import { PILL_HIT_SLOP } from '@/components/touchSlop';
import { TourTarget } from '@/features/tour/TourTarget';
import { scaledControl } from '@/layout/tabletScale';
import type { useKeepFoldInView } from '../hooks/useKeepFoldInView';
import type { useWeakSpotsFolds } from '../hooks/useWeakSpotsFolds';
import type { WeakSpotsTopicFilter } from '../hooks/useWeakSpotsTopicFilter';
import { formatCleanBody } from '../weakSpotsText';
import { SHOW_ALL_TOPICS_ACTION, UNSCORED_TITLE, formatLoadingLabel, formatUnscoredBody } from '../weakSpotsFilterText';
import { WeakSpotsContent } from './WeakSpotsContent';
import { WeakSpotsNotice } from './WeakSpotsNotice';
import { WeakSpotsSkeleton } from './WeakSpotsSkeleton';

type Props = {
  filter: WeakSpotsTopicFilter;
  /** The chosen topic's title; null at All topics. */
  topicTitle: string | null;
  /** Whether the view is drawing the scope row (the options are known). */
  hasScopeRow: boolean;
  folds: ReturnType<typeof useWeakSpotsFolds>;
  scroll: Pick<ReturnType<typeof useKeepFoldInView>, 'onFoldLayout' | 'keepFoldInView'>;
};

const openNewExam = () => router.push('/exam/new');
const pill = { height: scaledControl(46) };

/**
 * What Weak spots shows under the scope row: the skeleton, the read error, an empty state, or the sections.
 * The scope row is the view's, not drawn here, so it keeps its place (and an open topic panel) as these swap.
 */
export function WeakSpotsBody({ filter, topicTitle, hasScopeRow, folds, scroll }: Props) {
  if (filter.status === 'loading') return <WeakSpotsSkeleton showScopeBone={!hasScopeRow} label={formatLoadingLabel(topicTitle)} />;
  if (filter.status === 'error') {
    return (
      <WeakSpotsNotice icon="error" title="Could not read your weak spots" subtitle="Something went wrong reading them from this phone.">
        <PrimaryPill label="Try again" icon="refresh" tone="sheet" style={pill} onPress={filter.retry} />
      </WeakSpotsNotice>
    );
  }
  const { weakSpots } = filter;
  if (weakSpots.attemptCount === 0) {
    return (
      <WeakSpotsNotice icon="progress" title="No scores yet" subtitle={'Finish an exam first.\nYour scores and weak spots show up here.'}>
        <TourTarget id="progress.newExam" hitSlop={PILL_HIT_SLOP}>
          <PrimaryPill label="New exam" icon="add" tone="navy" style={pill} onPress={openNewExam} />
        </TourTarget>
      </WeakSpotsNotice>
    );
  }
  // Every item a pending essay: nothing is right or wrong yet, which is not the same as nothing missed.
  if (weakSpots.judgedItemCount === 0) {
    return (
      <WeakSpotsNotice icon="progress" title={UNSCORED_TITLE} subtitle={formatUnscoredBody(topicTitle)}>
        {topicTitle !== null && <Button label={SHOW_ALL_TOPICS_ACTION} variant="outline" onPress={filter.showAllTopics} />}
      </WeakSpotsNotice>
    );
  }
  if (weakSpots.missedItemCount === 0) {
    return (
      <WeakSpotsNotice icon="check" title="Nothing missed" subtitle={formatCleanBody(weakSpots.attemptCount, topicTitle)}>
        <TourTarget id="progress.newExam" hitSlop={PILL_HIT_SLOP}>
          <PrimaryPill label="New exam" icon="add" tone="navy" style={pill} onPress={openNewExam} />
        </TourTarget>
      </WeakSpotsNotice>
    );
  }
  return <WeakSpotsContent weakSpots={weakSpots} topicTitle={topicTitle} folds={folds} scroll={scroll} />;
}
