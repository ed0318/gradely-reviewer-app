import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Divider } from '@/components/Divider';
import { color, font } from '@/theme/theme';
import type { MostMissedGroup } from '../mostMissedGroups';
import type { PagingSummary } from '@/lib/paging';
import { MOST_MISSED_INTRO } from '../weakSpotsText';
import { MostMissedExamGroup } from './MostMissedExamGroup';
import { PagerRow } from '@/components/PagerRow';

type Props = {
  /** The page's questions, grouped by the attempt they were last missed in. */
  groups: readonly MostMissedGroup[];
  paging: PagingSummary;
  onPageChange: (pageIndex: number) => void;
  now: number;
};

/** The body of the Most missed fold: five questions to a page, grouped by the attempt they were last missed in. */
export function MostMissedSection({ groups, paging, onPageChange, now }: Props) {
  return (
    <>
      <Text style={styles.intro}>{MOST_MISSED_INTRO}</Text>
      {groups.map((group, index) => (
        <React.Fragment key={group.sourceAttemptId}>
          {index > 0 && (
            <View style={styles.groupRule}>
              <Divider />
            </View>
          )}
          <MostMissedExamGroup group={group} now={now} />
        </React.Fragment>
      ))}
      <PagerRow paging={paging} onPageChange={onPageChange} />
    </>
  );
}

const styles = StyleSheet.create({
  groupRule: { marginVertical: 4 },
  intro: { paddingHorizontal: 18, paddingVertical: 12, fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
