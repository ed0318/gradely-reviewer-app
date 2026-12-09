import React from 'react';
import { StyleSheet, View } from 'react-native';
import { BackBar } from '@/components/BackBar';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { color, radius, space } from '@/theme/theme';
import { EXAM_DETAIL } from '../examDetailText';

/** The detail while its first read is out: the back bar kept, then a card-shaped bone, the stats and the chart. No footer yet. */
export function ExamDetailSkeleton() {
  return (
    <>
      <BackBar label={EXAM_DETAIL.back} />
      <View style={styles.content} accessible accessibilityLabel={EXAM_DETAIL.loading} accessibilityState={{ busy: true }}>
        <Bone width="60%" height={22} style={styles.title} />
        <Bone width="40%" height={10} />
        <Card style={styles.card}>
          <Bone width="30%" height={9} />
          <Bone width="45%" height={16} style={styles.line} />
        </Card>
        <Bone width={80} height={9} style={styles.eyebrow} />
        <View style={styles.stats} />
        <View style={styles.chart} />
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 16, gap: 10 },
  title: { marginBottom: 4 },
  card: { padding: 16, paddingHorizontal: 18, marginTop: 10 },
  line: { marginTop: 10 },
  eyebrow: { marginTop: 12 },
  stats: { height: 44, borderRadius: radius.card, backgroundColor: color.rule },
  chart: { height: 130, borderRadius: radius.card, backgroundColor: color.rule },
});
