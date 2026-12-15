import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { space } from '@/theme/theme';
import { CHART_HEIGHT } from '../chartBars';
import { RECENT_SCORES_EYEBROW } from '../recentScores';
import { ProgressEyebrow } from './ProgressEyebrow';

/** Recent scores while a read is out: the chart's card, at its height, so nothing under it jumps. */
export function RecentScoresSkeleton() {
  return (
    <View style={styles.section} accessible accessibilityLabel="Loading recent scores">
      <ProgressEyebrow label={RECENT_SCORES_EYEBROW} />
      <Card style={styles.card}>
        <Bone width="100%" height={CHART_HEIGHT} />
        <Bone width="38%" height={10} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: space.section },
  card: { gap: 10, paddingTop: 12, paddingBottom: 12, paddingHorizontal: 18 },
});
