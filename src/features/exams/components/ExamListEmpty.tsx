import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { Button } from '@/components/Button';
import { EmptyState } from '@/components/EmptyState';
import { color, font, space } from '@/theme/theme';
import { EXAMS_SHOW_ALL, describeNoSearchMatch, describeSegmentEmpty } from '../examListText';
import type { ExamStatusFilter } from '../examListView';
import { ExamListFooter } from './ExamListFooter';

type Props = {
  statusFilter: ExamStatusFilter;
  searchTerm: string;
  isFilling: boolean;
  hasFillFailed: boolean;
  onRetryFill: () => void;
  onShowAll: () => void;
};

/**
 * What the list says when no row shows. While more rows are still being read, or the rest could not be, it says
 * that and never "no matches": the exam looked for may be on a page not read yet.
 */
export function ExamListEmpty({ statusFilter, searchTerm, isFilling, hasFillFailed, onRetryFill, onShowAll }: Props) {
  if (isFilling || hasFillFailed) return <ExamListFooter isFilling={isFilling} hasFillFailed={hasFillFailed} onRetry={onRetryFill} />;
  if (statusFilter !== 'all') {
    const words = describeSegmentEmpty(statusFilter, searchTerm);
    return (
      <>
        <EmptyState inline icon="exam" title={words.title} subtitle={words.body} />
        <Button label={EXAMS_SHOW_ALL} variant="outline" onPress={onShowAll} style={styles.action} />
      </>
    );
  }
  return <Text style={styles.noMatches}>{describeNoSearchMatch(searchTerm)}</Text>;
}

const styles = StyleSheet.create({
  action: { marginHorizontal: space.gutter, marginTop: 8 },
  noMatches: { paddingVertical: 32, paddingHorizontal: space.gutter, textAlign: 'center', fontFamily: font.uiRegular, fontSize: 14, color: color.inkMuted },
});
