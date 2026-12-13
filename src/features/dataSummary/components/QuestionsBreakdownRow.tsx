import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Collapsible } from '@/components/Collapsible';
import { Divider } from '@/components/Divider';
import { StatBar } from '@/components/StatBar';
import type { DataSummaryRead } from '@/db/repositories/dataSummaryReads';
import { color } from '@/theme/theme';
import { describeBiggestType, describeQuestionBars } from '../dataSummaryView';

/** gradely-app's "Scores" row: the total folded, the biggest question type beside it, one bar per type once opened. */
export function QuestionsBreakdownRow({ summary }: { summary: DataSummaryRead }) {
  return (
    <Collapsible
      title="Questions"
      subtitle={`${summary.questionCount} in total`}
      trailingText={describeBiggestType(summary) ?? undefined}
      trailingTextColor={color.primary}
      minHeight={58}
    >
      <Divider />
      <View style={styles.breakdown}>
        {describeQuestionBars(summary).map((bar) => (
          <StatBar key={bar.type} label={bar.label} fraction={bar.fraction} valueLabel={bar.valueLabel} labelWidth={92} />
        ))}
      </View>
    </Collapsible>
  );
}

const styles = StyleSheet.create({
  breakdown: { padding: 14, paddingHorizontal: 18 },
});
