import React from 'react';
import { StyleSheet } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import type { MissedTypeRow, TopicTrend } from '../weakSpots';
import {
  describeSummaryTopic,
  describeSummaryTotal,
  describeSummaryType,
  formatMissPercent,
  formatTotalMissed,
  formatTypeCount,
  formatTypeName,
} from '../weakSpotsText';
import { StudyTopicLink } from './StudyTopicLink';
import { SummaryFactRow } from './SummaryFactRow';

type Props = {
  /** The weakest topic. Missing once every topic is deleted, and at a chosen topic. */
  weakestTopic: TopicTrend | undefined;
  worstType: MissedTypeRow;
  /** Over the same window the scope line describes; judged items only. */
  missedItemCount: number;
  judgedItemCount: number;
  /** Whole percent of the judged items missed, worked out once with the counts. */
  missPercent: number;
};

/** What to look at first, in facts: the weakest topic, the type missed most, and the total missed. */
export function WeakSpotsSummary({ weakestTopic, worstType, missedItemCount, judgedItemCount, missPercent }: Props) {
  return (
    <Card style={styles.card}>
      {weakestTopic !== undefined && (
        <>
          <SummaryFactRow
            label="WEAKEST TOPIC"
            name={weakestTopic.title}
            percentText={`${weakestTopic.latestPercent}%`}
            accessibilityLabel={describeSummaryTopic(weakestTopic)}
          />
          <StudyTopicLink topicId={weakestTopic.topicId} topicTitle={weakestTopic.title} />
          <Divider />
        </>
      )}
      <SummaryFactRow
        label="TYPE MISSED MOST"
        name={formatTypeName(worstType.type)}
        percentText={formatMissPercent(worstType.missed, worstType.missPercent)}
        detail={formatTypeCount(worstType)}
        accessibilityLabel={describeSummaryType(worstType)}
      />
      <Divider />
      <SummaryFactRow
        label="TOTAL MISSED"
        name={formatTotalMissed(missedItemCount, judgedItemCount)}
        percentText={formatMissPercent(missedItemCount, missPercent)}
        accessibilityLabel={describeSummaryTotal(missedItemCount, judgedItemCount, missPercent)}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
});
