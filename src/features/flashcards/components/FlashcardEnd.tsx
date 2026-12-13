import React, { useEffect } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { Icon } from '@/components/Icon';
import { SeasonSpot } from '@/components/season/SeasonSpot';
import { SEASON_ART } from '@/theme/seasonArt';
import { color, font, space } from '@/theme/theme';

type Props = {
  /** This run's marks. */
  knew: number;
  learning: number;
  /** The whole topic's state now. */
  knownInTopic: number;
  totalInTopic: number;
  /** Cards still not known, for the "Study the n still learning" button. */
  stillLearningInTopic: number;
  onStudyStillLearning: () => void;
  onStartOver: () => void;
};

function Stat({ label, value, hasRule }: { label: string; value: number; hasRule: boolean }) {
  return (
    <View style={[styles.stat, hasRule && styles.rule]} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

/** After the last card: this run's counts, the whole topic's state, and what to do next. */
export function FlashcardEnd({ knew, learning, knownInTopic, totalInTopic, stillLearningInTopic, onStudyStillLearning, onStartOver }: Props) {
  const topicLine = `${knownInTopic} of ${totalInTopic} known in this topic`;
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Deck done. Knew it ${knew}. Still learning ${learning}. ${topicLine}.`);
  }, [knew, learning, topicLine]);

  const hasLeftToStudy = stillLearningInTopic > 0;
  return (
    <View style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        {SEASON_ART ? (
          <SeasonSpot width={126} />
        ) : (
          <View style={styles.tile}>
            <Icon name="check" size={26} color={color.primary} />
          </View>
        )}
        <Text style={styles.title} accessibilityRole="header">
          Deck done
        </Text>
        <Card style={styles.stats}>
          <Stat label="KNEW IT" value={knew} hasRule />
          <Stat label="STILL LEARNING" value={learning} hasRule={false} />
        </Card>
        <Text style={styles.topicLine}>{topicLine}</Text>
      </ScrollView>
      <View style={styles.footer}>
        {hasLeftToStudy && <Button label={`Study the ${stillLearningInTopic} still learning`} onPress={onStudyStillLearning} />}
        <Button label="Start over" variant={hasLeftToStudy ? 'quiet' : 'primary'} onPress={onStartOver} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: 560, alignSelf: 'center' },
  content: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 14, paddingHorizontal: space.gutter, paddingTop: 8 },
  tile: { width: 56, height: 56, borderRadius: 999, backgroundColor: color.primaryTint, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: font.title, fontSize: 24, color: color.ink },
  stats: { flexDirection: 'row', alignSelf: 'stretch' },
  stat: { flex: 1, minWidth: 0, minHeight: 64, gap: 4, justifyContent: 'center', paddingVertical: 10, paddingHorizontal: 14 },
  rule: { borderRightWidth: 1, borderRightColor: color.rule },
  statLabel: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.7, color: color.inkMuted },
  statValue: { fontFamily: font.monoStrong, fontSize: 22, color: color.ink },
  topicLine: { fontFamily: font.uiRegular, fontSize: 13, color: color.inkMuted, textAlign: 'center' },
  footer: { gap: 6, paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom },
});
