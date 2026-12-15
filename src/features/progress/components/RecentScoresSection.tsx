import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { TourTarget } from '@/features/tour/TourTarget';
import { color, font, space } from '@/theme/theme';
import {
  RECENT_SCORES_EYEBROW,
  RECENT_SCORES_LIMIT,
  describeChange,
  describeRecentScoresChart,
  formatAverageLine,
  formatRecentScoresTitle,
  type RecentScores,
} from '../recentScores';
import { ProgressEyebrow } from './ProgressEyebrow';
import { ScoreChart } from './ScoreChart';

const CHANGE_COLOR = { up: color.ok, down: color.rust, same: color.inkMuted } as const;

/**
 * RECENT SCORES: the last finished exams as bars, then the average and, with ten, the change on the five before.
 * Nothing is drawn with no scored exam. The chart is one element for a screen reader; the summary line is its own.
 */
export function RecentScoresSection({ scores }: { scores: RecentScores }) {
  const { bars, averagePercent, changePercent } = scores;
  const inputs = useMemo(() => bars.map((bar, index) => ({ attemptNumber: index + 1, percent: bar.percent })), [bars]);
  if (bars.length === 0 || averagePercent === null) return null;
  const change = changePercent === null ? null : describeChange(changePercent);
  return (
    <TourTarget id="progress.scores" style={styles.section}>
      <ProgressEyebrow label={RECENT_SCORES_EYEBROW} count={bars.length} />
      <ScoreChart
        inputs={inputs}
        tries={bars.length}
        barCount={RECENT_SCORES_LIMIT}
        showAttemptNumbers={false}
        title={formatRecentScoresTitle(bars.length)}
        accessibilityLabel={describeRecentScoresChart(bars)}
      />
      <View style={styles.summary}>
        <Text style={styles.average}>{formatAverageLine(averagePercent)}</Text>
        {change && <Text style={[styles.change, { color: CHANGE_COLOR[change.direction] }]}>{change.text}</Text>}
      </View>
    </TourTarget>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.section },
  summary: { marginTop: 10, gap: 2 },
  average: { fontFamily: font.rowTitle, fontSize: 14, color: color.ink },
  change: { fontFamily: font.rowTitle, fontSize: 14 },
});
