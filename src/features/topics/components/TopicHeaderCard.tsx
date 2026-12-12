import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { TopicHeaderFields } from '../queries';
import { ACTIVE_THEME } from '@/theme/seasons';
import { color, font, space } from '@/theme/theme';

type Props = {
  topic: Pick<TopicHeaderFields, 'title' | 'subjectLabel'>;
  questionCount: number;
  examCount: number;
};

const IS_CLASSIC = ACTIVE_THEME === 'classic';

/**
 * The topic's title and how much is in it. It sits under the back bar inside a `SeasonHeaderBlock`
 * (gradely-app's ClassHeader), so its text reads the header ink; the classic book keeps its ruled card.
 */
export function TopicHeaderCard({ topic, questionCount, examCount }: Props) {
  const eyebrow = topic.subjectLabel ? `TOPIC · ${topic.subjectLabel.toUpperCase()}` : 'TOPIC';
  return (
    <View style={[styles.root, IS_CLASSIC && styles.rootClassic]}>
      <Text style={styles.eyebrow} numberOfLines={1}>
        {eyebrow}
      </Text>
      <Text style={styles.title} accessibilityRole="header">
        {topic.title}
      </Text>
      <View style={styles.counts}>
        <Text style={styles.countText}>
          <Text style={styles.countNumber}>{questionCount}</Text> {questionCount === 1 ? 'question' : 'questions'}
        </Text>
        <Text style={styles.countText}>
          <Text style={styles.countNumber}>{examCount}</Text> {examCount === 1 ? 'exam' : 'exams'} made
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { paddingHorizontal: space.gutter, paddingTop: 6, paddingBottom: 14, gap: 8 },
  rootClassic: { backgroundColor: color.paper, borderBottomWidth: 1, borderBottomColor: color.line, marginBottom: 12 },
  eyebrow: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.headerInkMuted },
  title: { fontFamily: font.title, fontSize: 30, lineHeight: 33, letterSpacing: -0.6, color: color.headerInk },
  counts: { flexDirection: 'row', gap: 16 },
  countText: { fontFamily: font.uiRegular, fontSize: 13, color: color.headerInkMuted },
  countNumber: { fontFamily: font.monoStrong, color: color.headerInk },
});
