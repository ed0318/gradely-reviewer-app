import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { color, font } from '@/theme/theme';
import type { MostMissedGroup } from '../mostMissedGroups';
import type { MissedTypeRow, MostMissedQuestion, TopicTrend } from '../weakSpots';
import { describeSummaryTopic, describeSummaryType, formatSummaryFrom, formatTypeCount, formatTypeName } from '../weakSpotsText';
import { GroupRetakeButton } from './GroupRetakeButton';
import { SummaryFactRow } from './SummaryFactRow';

type Props = {
  /** The weakest topic. Missing once every topic is deleted. */
  weakestTopic: TopicTrend | undefined;
  worstType: MissedTypeRow;
  /** The exam holding the most-missed question: the one retake the summary offers. */
  retakeGroup: MostMissedGroup;
  busyKey: string | null;
  isRetakeBusy: boolean;
  onRetake: (question: MostMissedQuestion) => void;
  now: number;
};

/** What to work on first, in two facts and one action. The only place a retake is not tucked inside a fold. */
export function WeakSpotsSummary({ weakestTopic, worstType, retakeGroup, busyKey, isRetakeBusy, onRetake, now }: Props) {
  return (
    <Card style={styles.card}>
      {weakestTopic !== undefined && (
        <>
          <SummaryFactRow
            label="WEAKEST TOPIC"
            name={weakestTopic.title}
            percent={weakestTopic.latestPercent}
            accessibilityLabel={describeSummaryTopic(weakestTopic)}
          />
          <Divider />
        </>
      )}
      <SummaryFactRow
        label="TYPE MISSED MOST"
        name={formatTypeName(worstType.type)}
        percent={worstType.missPercent}
        detail={formatTypeCount(worstType)}
        accessibilityLabel={describeSummaryType(worstType)}
      />
      <Divider />
      <View style={styles.action}>
        <GroupRetakeButton group={retakeGroup} busyKey={busyKey} isRetakeBusy={isRetakeBusy} onRetake={onRetake} />
        <Text style={styles.caption}>{formatSummaryFrom(retakeGroup, now)}</Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { marginBottom: 10 },
  action: { paddingHorizontal: 18, paddingVertical: 12, gap: 8 },
  caption: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
