import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Bone } from '@/components/Bone';
import { Card } from '@/components/Card';
import { Divider } from '@/components/Divider';
import { Eyebrow } from '@/components/Eyebrow';
import { useIsLargeText } from '@/layout/useIsLargeText';
import { color, radius, space } from '@/theme/theme';

const ROWS = [0, 1, 2];

/**
 * Home's body while its first reads are out, drawn as gradely-app's TodaySkeleton is:
 * grey blocks where the Next step card, the strip and the two cards go, then ruled cards of bones. The header above it is
 * real, because the name and the date need no read.
 */
export function HomeSkeleton() {
  const isLargeText = useIsLargeText();
  return (
    <View style={styles.content} accessible accessibilityLabel="Loading Home">
      <View style={styles.nextStep} />
      <View style={styles.progressStrip} />
      <View style={[styles.cards, isLargeText && styles.cardsStacked]}>
        <View style={styles.card} />
        <View style={styles.card} />
      </View>
      <Eyebrow label="CONTINUE REVIEWING" />
      <Card style={styles.section}>
        {ROWS.map((row) => (
          <React.Fragment key={row}>
            {row > 0 && <Divider />}
            <View style={styles.row}>
              <View style={styles.words}>
                <Bone width="62%" height={11} />
                <Bone width="44%" height={9} style={styles.secondLine} />
              </View>
              <Bone width={64} height={14} />
            </View>
          </React.Fragment>
        ))}
      </Card>
      <Eyebrow label="YOUR TOPICS" />
      <View style={styles.strip}>
        <View style={styles.stripCard} />
        <View style={styles.stripCard} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { paddingHorizontal: space.gutter, paddingTop: 8, paddingBottom: 32 },
  // The Next step card, the progress strip and the New exam and New topic cards, at the heights they draw.
  nextStep: { backgroundColor: color.rule, borderRadius: radius.card, height: 68, marginBottom: space.gap },
  progressStrip: { backgroundColor: color.rule, borderRadius: radius.card, height: 64, marginBottom: space.section },
  cards: { flexDirection: 'row', gap: space.gap, marginBottom: space.section },
  cardsStacked: { flexDirection: 'column' },
  card: { flex: 1, backgroundColor: color.rule, borderRadius: radius.card, height: 108 },
  section: { marginBottom: space.section },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 60, paddingHorizontal: 18 },
  words: { flex: 1 },
  secondLine: { marginTop: 8 },
  strip: { flexDirection: 'row', gap: 10 },
  stripCard: { width: 148, height: 88, borderRadius: radius.card, backgroundColor: color.rule },
});
