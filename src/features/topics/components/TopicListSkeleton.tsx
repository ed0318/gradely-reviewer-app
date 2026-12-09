import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { space } from '@/theme/theme';

const CARDS = [0, 1, 2, 3];

/** The Topics list while its first read is out: a few folded cards, as gradely-app's Classes tab draws. */
export function TopicListSkeleton() {
  return (
    <View style={styles.content} accessible accessibilityLabel="Loading topics">
      <Bone width={96} height={9} style={styles.eyebrow} />
      {CARDS.map((card) => (
        <Card key={card} style={styles.card}>
          <Bone width="52%" height={14} />
          <Bone width={64} height={9} style={styles.counts} />
          <Bone width="40%" height={9} style={styles.updated} />
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingBottom: 32 },
  eyebrow: { marginTop: 6, marginBottom: 14 },
  card: { marginBottom: space.gap, padding: 16, paddingHorizontal: 18 },
  counts: { marginTop: 7 },
  updated: { marginTop: 7 },
});
