import React, { useCallback, useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { PushedScreenHeader } from '@/components/PushedScreenHeader';
import { Screen } from '@/components/Screen';
import { TemplateDisclaimer } from '@/features/templates/components/TemplateDisclaimer';
import { TemplateGradeNote } from '@/features/templates/components/TemplateGradeNote';
import { TemplateImportFooter } from '@/features/templates/components/TemplateImportFooter';
import { TemplateQuestionRow } from '@/features/templates/components/TemplateQuestionRow';
import { TemplateSetRow } from '@/features/templates/components/TemplateSetRow';
import { useShowAllGrades } from '@/features/templates/hooks/useShowAllGrades';
import { useTemplateQuestionPicker } from '@/features/templates/hooks/useTemplateQuestionPicker';
import { describeImportButton, describeIntoTopic, describeNoGradeSetsTitle, describeSelected, TEMPLATE_IMPORT_WORDS } from '@/features/templates/templateImportWords';
import type { TemplatePickerRow } from '@/features/templates/templatePickerRows';
import { useTopicSummary } from '@/features/topics/hooks/useTopicSummary';
import { color, font, space } from '@/theme/theme';

const WORDS = TEMPLATE_IMPORT_WORDS.questions;
const keyOfRow = (row: TemplatePickerRow) => row.key;
const typeOfRow = (row: TemplatePickerRow) => row.kind;

/** Import from templates, step two: one subject's sets and questions to tick, and the Import button. Works offline and costs nothing. */
export default function TemplateQuestionsScreen() {
  const { id, subjectKey, grade: gradeParam } = useLocalSearchParams<{ id: string; subjectKey: string; grade?: string }>();
  const { state: summary, retry } = useTopicSummary(id);
  const topicTitle = summary.status === 'ready' ? summary.topic.title : '';
  const picker = useTemplateQuestionPicker(id, topicTitle, subjectKey, gradeParam);
  const showAllGrades = useShowAllGrades();
  const { toggleSet, toggleExpanded, toggleQuestion, isImporting, grade } = picker;

  const renderRow = useCallback(
    ({ item }: { item: TemplatePickerRow }) =>
      item.kind === 'set' ? (
        <TemplateSetRow
          templateId={item.templateId}
          title={item.title}
          questionCount={item.questionCount}
          gradesText={item.gradesText}
          alreadyInCount={item.alreadyInCount}
          tickState={item.tickState}
          isExpanded={item.isExpanded}
          isDisabled={isImporting}
          onToggle={toggleSet}
          onExpand={toggleExpanded}
        />
      ) : (
        <TemplateQuestionRow itemId={item.itemId} number={item.number} text={item.text} isTicked={item.isTicked} isAlreadyIn={item.isAlreadyIn} isDisabled={isImporting} onToggle={toggleQuestion} />
      ),
    [toggleSet, toggleExpanded, toggleQuestion, isImporting],
  );

  const gradeNote = useMemo(() => (grade === null ? null : <TemplateGradeNote grade={grade} onShowAll={showAllGrades} />), [grade, showAllGrades]);

  if (summary.status !== 'ready' || picker.isTopicGone || picker.status === 'unknown') {
    return (
      <Screen>
        <BackBar label={WORDS.backLabel} />
        {summary.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
        {(summary.status === 'missing' || picker.isTopicGone) && <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />}
        {summary.status === 'error' && (
          <EmptyStateWithAction icon="error" title="Couldn't open the topic" subtitle="Something went wrong reading it from this phone." actionLabel="Try again" onAction={retry} />
        )}
        {summary.status === 'ready' && !picker.isTopicGone && <EmptyState icon="topics" title={WORDS.unknownTitle} subtitle={WORDS.unknownSubtitle} />}
      </Screen>
    );
  }

  const isReady = picker.status === 'ready';
  const hasNoGradeSets = picker.status === 'no_grade_sets' && grade !== null;
  return (
    <Screen>
      <PushedScreenHeader backLabel={WORDS.backLabel} eyebrow={describeIntoTopic(summary.topic.title)} title={picker.subjectName} />
      {hasNoGradeSets && (
        <EmptyStateWithAction icon="topics" title={describeNoGradeSetsTitle(grade)} subtitle={WORDS.noGradeSetsSubtitle} actionLabel={WORDS.noGradeSetsAction} onAction={showAllGrades} />
      )}
      {picker.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
      {picker.status === 'read_failed' && (
        <EmptyStateWithAction icon="error" title={WORDS.readFailedTitle} subtitle={WORDS.readFailedSubtitle} actionLabel={WORDS.tryAgain} onAction={picker.retryRead} />
      )}
      {isReady && (
        <>
          <View style={styles.top}>
            <Text style={styles.count} accessibilityLiveRegion="polite">
              {describeSelected(picker.selectedCount)}
            </Text>
            {!picker.hasNothingLeft && (
              <Text style={styles.toggle} onPress={picker.toggleAll} disabled={picker.isImporting} accessibilityRole="button" accessibilityState={{ disabled: picker.isImporting }} suppressHighlighting>
                {picker.isAllSelected ? WORDS.clear : WORDS.selectAll}
              </Text>
            )}
          </View>
          {/* Opening a set inserts rows under it: keep the tapped row where it is instead of anchoring on the next one. */}
          <FlashList
            data={picker.rows}
            renderItem={renderRow}
            extraData={picker.isImporting}
            keyExtractor={keyOfRow}
            getItemType={typeOfRow}
            maintainVisibleContentPosition={{ disabled: true }}
            ListHeaderComponent={gradeNote}
            ListFooterComponent={TemplateDisclaimer}
            showsVerticalScrollIndicator={false}
          />
          <TemplateImportFooter
            label={describeImportButton(picker.selectedCount, picker.hasNothingLeft)}
            isDisabled={picker.selectedCount === 0 || picker.isOverLimit}
            isBusy={picker.isImporting}
            error={picker.notice}
            limitNote={picker.limitNote}
            onImport={picker.importSelected}
          />
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  loading: { marginTop: 48 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.gutter, minHeight: 48 },
  count: { fontFamily: font.ui, fontSize: 13.5, color: color.inkMuted },
  toggle: { fontFamily: font.eyebrow, fontSize: 14, color: color.primary, minHeight: 44, textAlignVertical: 'center', paddingVertical: 12, paddingLeft: 16 },
});
