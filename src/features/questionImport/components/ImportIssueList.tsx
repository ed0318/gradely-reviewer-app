import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { describeIssueCount } from '../importMessages';
import type { ImportIssue } from '../questionSheet';

/** How many problem rows the preview lists before folding the rest into a count. */
const ISSUES_SHOWN = 8;

/** The clay box of rows that were left out, each by its Excel row number. */
export function ImportIssueList({ issues, hasQuestions }: { issues: readonly ImportIssue[]; hasQuestions: boolean }) {
  if (issues.length === 0) return null;
  return (
    <View style={styles.box}>
      <Text style={styles.title} accessibilityRole="header">
        {describeIssueCount(issues.length)}
      </Text>
      {issues.slice(0, ISSUES_SHOWN).map((issue, index) => (
        // The same row can be reported twice (two problems), so the position is part of the key.
        <Text key={`${issue.row}-${index}`} style={styles.issue}>
          {issue.row > 0 ? `Row ${issue.row}: ` : ''}
          {issue.message}
        </Text>
      ))}
      {issues.length > ISSUES_SHOWN && <Text style={styles.issue}>and {issues.length - ISSUES_SHOWN} more.</Text>}
      {hasQuestions && <Text style={styles.note}>Those rows are skipped. The rest still import.</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  box: { backgroundColor: color.clayTint, borderRadius: radius.card, padding: 16, marginTop: 10 },
  title: { fontFamily: font.rowTitle, fontSize: 13.5, color: color.clay, marginBottom: 6 },
  issue: { fontFamily: font.uiRegular, fontSize: 12.5, lineHeight: 18, color: color.clay, marginTop: 2 },
  note: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted, marginTop: 8 },
});
