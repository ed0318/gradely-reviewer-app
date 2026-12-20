import React, { memo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { CardSlice } from '@/components/CardSlice';
import type { QuestionType } from '@/db/records';
import { color, font } from '@/theme/theme';
import { TYPE_LABEL } from '../questionRules';

type Props = { type: QuestionType; count: number; isFirst: boolean; isLast: boolean };

/** "MULTIPLE CHOICE · 52 questions", the band above each section, inside the list's card. */
export const SectionHeaderRow = memo(function SectionHeaderRow({ type, count, isFirst, isLast }: Props) {
  const countLabel = `${count} ${count === 1 ? 'question' : 'questions'}`;
  return (
    <CardSlice isFirst={isFirst} isLast={isLast}>
      <View style={styles.root} accessible accessibilityRole="header" accessibilityLabel={`${TYPE_LABEL[type]}, ${countLabel}`}>
        <Text style={styles.label}>{TYPE_LABEL[type].toUpperCase()}</Text>
        <Text style={styles.count}>{countLabel}</Text>
      </View>
    </CardSlice>
  );
});

const styles = StyleSheet.create({
  root: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: color.paper,
  },
  label: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.9, color: color.inkMuted },
  count: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
});
