import React, { useCallback } from 'react';
import { StyleSheet, Text } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { locateCardSlice } from '@/components/locateCardSlice';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { TemplateBrowseQuestionRow } from '@/features/templates/components/TemplateBrowseQuestionRow';
import { TemplateBrowseSetRow } from '@/features/templates/components/TemplateBrowseSetRow';
import { TemplateDisclaimer } from '@/features/templates/components/TemplateDisclaimer';
import { TemplateGradeNote } from '@/features/templates/components/TemplateGradeNote';
import { useShowAllGrades } from '@/features/templates/hooks/useShowAllGrades';
import { useTemplateBrowse } from '@/features/templates/hooks/useTemplateBrowse';
import type { TemplateBrowseRow } from '@/features/templates/templateBrowseRows';
import { describeBrowseEyebrow, TEMPLATE_BROWSE_WORDS } from '@/features/templates/templateBrowseWords';
import { describeNoGradeSetsTitle } from '@/features/templates/templateImportWords';
import { color, font, space } from '@/theme/theme';

const WORDS = TEMPLATE_BROWSE_WORDS.subject;
const keyOfRow = (row: TemplateBrowseRow) => row.key;
const typeOfRow = (row: TemplateBrowseRow) => row.kind;

/** One subject's sets, collapsed; a tap opens a set's questions with the right answer marked. Read only, bundled, offline. */
export default function BrowseTemplateQuestionsScreen() {
  const { subjectKey, grade: gradeParam } = useLocalSearchParams<{ subjectKey: string; grade?: string }>();
  const browse = useTemplateBrowse(subjectKey, gradeParam);
  const showAllGrades = useShowAllGrades();
  const { toggleExpanded, grade } = browse;
  const rowCount = browse.rows.length;

  const renderRow = useCallback(
    ({ item, index }: { item: TemplateBrowseRow; index: number }) => {
      const { isFirst, isLast } = locateCardSlice(index, rowCount);
      return item.kind === 'set' ? (
        <TemplateBrowseSetRow templateId={item.templateId} title={item.title} questionCount={item.questionCount} gradesText={item.gradesText} isExpanded={item.isExpanded} isFirst={isFirst} isLast={isLast} onToggle={toggleExpanded} />
      ) : (
        <TemplateBrowseQuestionRow number={item.number} text={item.text} type={item.type} choices={item.choices} answerIsTrue={item.answerIsTrue} isFirst={isFirst} isLast={isLast} />
      );
    },
    [toggleExpanded, rowCount],
  );

  const ListHeader = useCallback(
    () => (
      <>
        <Text style={styles.line}>{WORDS.line}</Text>
        {grade !== null && <TemplateGradeNote grade={grade} onShowAll={showAllGrades} />}
      </>
    ),
    [grade, showAllGrades],
  );

  if (browse.status === 'unknown') {
    return (
      <Screen>
        <BackBar label={WORDS.backLabel} />
        <EmptyState icon="topics" title={WORDS.unknownTitle} subtitle={WORDS.unknownSubtitle} />
      </Screen>
    );
  }
  if (browse.status === 'no_grade_sets' && grade !== null) {
    return (
      <Screen>
        <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeBrowseEyebrow(browse.level)} title={browse.subjectName} />
        <EmptyStateWithAction icon="topics" title={describeNoGradeSetsTitle(grade)} subtitle={WORDS.noGradeSetsSubtitle} actionLabel={WORDS.noGradeSetsAction} onAction={showAllGrades} />
      </Screen>
    );
  }
  return (
    <Screen>
      <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeBrowseEyebrow(browse.level)} title={browse.subjectName} />
      <FlashList
        data={browse.rows}
        renderItem={renderRow}
        keyExtractor={keyOfRow}
        getItemType={typeOfRow}
        // Opening a set inserts rows under it: keep the tapped row where it is instead of anchoring on the next one.
        maintainVisibleContentPosition={{ disabled: true }}
        ListHeaderComponent={ListHeader}
        ListFooterComponent={TemplateDisclaimer}
        showsVerticalScrollIndicator={false}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  line: { fontFamily: font.uiRegular, fontSize: 13.5, lineHeight: 20, color: color.inkMuted, paddingHorizontal: space.gutter, marginTop: 14, marginBottom: 18 },
});
