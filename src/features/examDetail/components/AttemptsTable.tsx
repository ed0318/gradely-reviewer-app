import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Card } from '@/components/Card';
import { TablePager } from '@/components/TablePager';
import { color, font } from '@/theme/theme';
import type { HistoryRow } from '../examDetailView';
import type { useAttemptsPaging } from '../hooks/useAttemptsPaging';
import { AttemptRow, ATTEMPT_COLUMNS } from './AttemptRow';

type Props = { paging: ReturnType<typeof useAttemptsPaging>; onOpenAttempt: (attemptId: string) => void };

/** The finished attempts, newest first, ten to a page. At most ten plain rows, so no list is needed. */
export function AttemptsTable({ paging, onOpenAttempt }: Props) {
  const { paging: summary, pageRows, goToPreviousPage, goToNextPage } = paging;
  return (
    <Card>
      <View style={styles.head}>
        <Text style={[styles.heading, { width: ATTEMPT_COLUMNS.number }]}>#</Text>
        <Text style={[styles.heading, styles.headingDate]}>DATE</Text>
        <Text style={[styles.heading, { width: ATTEMPT_COLUMNS.score }]}>SCORE</Text>
        <Text style={[styles.heading, { width: ATTEMPT_COLUMNS.time }]}>TIME</Text>
        {/* Holds the place of each row's chevron, so the columns line up. */}
        <View style={{ width: ATTEMPT_COLUMNS.chevron }} />
      </View>
      {pageRows.map((row: HistoryRow) => (
        <AttemptRow key={row.attemptId} row={row} onOpen={onOpenAttempt} />
      ))}
      <TablePager paging={summary} onPrevious={goToPreviousPage} onNext={goToNextPage} />
    </Card>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', gap: 8, paddingVertical: 7, paddingHorizontal: 12, backgroundColor: color.paper },
  heading: { fontFamily: font.eyebrow, fontSize: 11, letterSpacing: 0.7, color: color.inkMuted },
  headingDate: { flex: 1, minWidth: 0 },
});
