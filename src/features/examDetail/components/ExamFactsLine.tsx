import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font } from '@/theme/theme';
import { EXAM_DETAIL, describeExamFacts } from '../examDetailText';

type Props = {
  /** Null once the topic is deleted. */
  topicTitle: string | null;
  itemCount: number;
  createdAt: number;
};

/** The topic's title, then "30 items · Made Dec 8, 2026". */
export function ExamFactsLine({ topicTitle, itemCount, createdAt }: Props) {
  return (
    <View style={styles.root} accessible accessibilityLabel={`${topicTitle ?? EXAM_DETAIL.topicGone}. ${describeExamFacts(itemCount, createdAt)}`}>
      <Text style={styles.topic}>{topicTitle ?? EXAM_DETAIL.topicGone}</Text>
      <Text style={styles.facts}>{describeExamFacts(itemCount, createdAt)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 3 },
  topic: { fontFamily: font.rowTitle, fontSize: 14.5, color: color.inkMuted },
  facts: { fontFamily: font.mono, fontSize: 11, color: color.inkMuted },
});
