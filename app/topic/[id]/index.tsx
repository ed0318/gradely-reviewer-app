import React, { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet } from 'react-native';
import { FlashList, type FlashListRef } from '@shopify/flash-list';
import { useLocalSearchParams } from 'expo-router';
import { BackBar } from '@/components/BackBar';
import { BAR_ACTION_HIT_SLOP } from '@/components/touchSlop';
import { useConfirmDelete } from '@/components/ConfirmDeleteModal';
import { EmptyState } from '@/components/EmptyState';
import { EmptyStateWithAction } from '@/components/EmptyStateWithAction';
import { Screen } from '@/components/Screen';
import { SeasonHeaderBlock } from '@/components/season/SeasonHeaderBlock';
import { useMenuAnchor } from '@/components/AnchoredMenu';
import { locateCardSlice } from '@/components/locateCardSlice';
import { TourTarget } from '@/features/tour/TourTarget';
import { AddQuestionButton } from '@/features/questions/components/AddQuestionButton';
import { QuestionRow } from '@/features/questions/components/QuestionRow';
import { QuestionUndoToast } from '@/features/questions/components/QuestionUndoToast';
import { SectionHeaderRow } from '@/features/questions/components/SectionHeaderRow';
import type { QuestionListEntry } from '@/features/questions/questionListRows';
import { TopicDetailsDialog } from '@/features/topics/components/TopicDetailsDialog';
import { TopicFullNotice } from '@/features/topics/components/TopicFullNotice';
import { TopicFillFooter } from '@/features/topics/components/TopicFillFooter';
import { TopicHeaderCard } from '@/features/topics/components/TopicHeaderCard';
import { TopicListEmpty } from '@/features/topics/components/TopicListEmpty';
import { TopicListHeader } from '@/features/topics/components/TopicListHeader';
import { TopicMenu } from '@/features/topics/components/TopicMenu';
import { TopicMenuButton } from '@/features/topics/components/TopicMenuButton';
import { buildDeleteTopicWarning } from '@/features/topics/deleteTopicWarning';
import { useTopicScreen } from '@/features/topics/hooks/useTopicScreen';
import { color } from '@/theme/theme';

const keyOfEntry = (entry: QuestionListEntry) => entry.key;
const typeOfEntry = (entry: QuestionListEntry) => entry.kind;

/** Mockup 3: one topic. Its questions by section, search and type filter, Add question, and the ⋮ menu. */
export default function TopicScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const listRef = useRef<FlashListRef<QuestionListEntry>>(null);
  const screen = useTopicScreen(id, listRef);
  const { summary, questions, entries, deletion, typeFilter } = screen;
  // The ⋮ menu drops down from the ⋮ itself (gradely-app's class screen).
  const { ref: menuRef, anchor: menuAnchor, open: openMenu, close: closeMenu } = useMenuAnchor();
  const [isRenaming, setIsRenaming] = useState(false);
  const { confirmDelete, confirmModal } = useConfirmDelete();
  const { changeFilter } = screen;
  const showAllTypes = useCallback(() => changeFilter('all'), [changeFilter]);

  const askToDeleteTopic = useCallback(() => {
    if (summary.status !== 'ready') return;
    confirmDelete({
      title: `Delete “${summary.topic.title}”?`,
      confirmLabel: 'Delete topic',
      ...buildDeleteTopicWarning(questions.totalCount, summary.examCount),
      onConfirm: screen.deleteTopicAndLeave,
    });
  }, [summary, questions.totalCount, confirmDelete, screen.deleteTopicAndLeave]);

  const entryCount = entries.length;
  // More rows are coming (the next page, or the type filter's fill): the last loaded row does not close the card yet.
  const hasMoreEntries = questions.hasMore || typeFilter.isFilling;
  const renderEntry = useCallback(
    ({ item, index }: { item: QuestionListEntry; index: number }) => {
      const { isFirst, isLast } = locateCardSlice(index, entryCount, hasMoreEntries);
      return item.kind === 'header' ? (
        <SectionHeaderRow type={item.type} count={item.count} isFirst={isFirst} isLast={isLast} />
      ) : (
        <QuestionRow question={item.question} number={item.number} onOpen={screen.openQuestion} onDelete={screen.deleteQuestion} onOpening={screen.onRowOpening} isFirst={isFirst} isLast={isLast} />
      );
    },
    [screen.openQuestion, screen.deleteQuestion, screen.onRowOpening, entryCount, hasMoreEntries],
  );

  const listHeader = useMemo(
    () =>
      summary.status === 'ready' ? (
        <TopicListHeader
          questionCount={questions.totalCount}
          onMakeExam={screen.makeExam}
          onStudyWithFlashcards={screen.studyWithFlashcards}
          examCount={summary.examCount}
          onSeeProgress={screen.seeProgress}
          controls={{
            filter: typeFilter.filter,
            options: typeFilter.options,
            countText: typeFilter.countText,
            isFilterDisabled: typeFilter.isFilterDisabled,
            onChangeSearch: screen.setSearch,
            onChangeFilter: screen.changeFilter,
          }}
        />
      ) : null,
    [
      summary,
      questions.totalCount,
      screen.makeExam,
      screen.studyWithFlashcards,
      screen.seeProgress,
      screen.setSearch,
      screen.changeFilter,
      typeFilter.filter,
      typeFilter.options,
      typeFilter.countText,
      typeFilter.isFilterDisabled,
    ],
  );

  const listEmpty = (
    <TopicListEmpty
      status={questions.status}
      filter={typeFilter.filter}
      isFilling={typeFilter.isFilling}
      hasFillFailed={typeFilter.hasFillFailed}
      isSearching={screen.isSearching}
      totalCount={questions.totalCount}
      onRetryRead={questions.retry}
      onRetryFill={typeFilter.retryFill}
      onShowAllTypes={showAllTypes}
      onImport={screen.importQuestions}
      onImportTemplates={screen.importFromTemplates}
      onWrite={screen.addQuestion}
      isWriting={screen.isAdding}
    />
  );

  const listFooter =
    entries.length > 0 ? (
      <TopicFillFooter filter={typeFilter.filter} isFilling={typeFilter.isFilling} hasFillFailed={typeFilter.hasFillFailed} onRetry={typeFilter.retryFill} />
    ) : null;

  if (summary.status !== 'ready') {
    return (
      <Screen>
        <BackBar label="Topics" />
        {summary.status === 'loading' && <ActivityIndicator style={styles.loading} color={color.primary} accessibilityLabel="Loading" />}
        {summary.status === 'missing' && <EmptyState icon="topics" title="Topic not found" subtitle="It may have been deleted." />}
        {summary.status === 'error' && (
          <EmptyStateWithAction icon="error" title="Couldn't open the topic" subtitle="Something went wrong reading it from this phone." actionLabel="Try again" onAction={screen.retrySummary} />
        )}
      </Screen>
    );
  }

  return (
    <Screen>
      <SeasonHeaderBlock>
        <BackBar
          label="Topics"
          trailing={
            <TourTarget id="topic.menu" hitSlop={BAR_ACTION_HIT_SLOP} isEnabled={questions.totalCount > 0}>
              <TopicMenuButton anchorRef={menuRef} isExporting={screen.isExporting} onPress={openMenu} />
            </TourTarget>
          }
        />
        <TopicHeaderCard topic={summary.topic} questionCount={questions.totalCount} examCount={summary.examCount} />
      </SeasonHeaderBlock>
      <FlashList
        ref={listRef}
        data={entries}
        renderItem={renderEntry}
        keyExtractor={keyOfEntry}
        getItemType={typeOfEntry}
        onEndReached={screen.loadMoreRows}
        onEndReachedThreshold={1.5}
        ListHeaderComponent={listHeader}
        ListEmptyComponent={listEmpty}
        ListFooterComponent={listFooter}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.listContent}
      />
      {deletion.deleted ? (
        <QuestionUndoToast key={deletion.deleted.question.id} number={deletion.deleted.number} onUndo={deletion.undoDelete} />
      ) : (
        <AddQuestionButton onPress={screen.addQuestion} isBusy={screen.isAdding} isPointedAt={questions.totalCount > 0} />
      )}
      <TopicMenu
        anchor={menuAnchor}
        topicTitle={summary.topic.title}
        canExport={questions.totalCount > 0}
        onClose={closeMenu}
        onRename={() => setIsRenaming(true)}
        onImportTemplates={screen.importFromTemplates}
        onImport={screen.importQuestions}
        onExport={screen.exportTopic}
        onDelete={askToDeleteTopic}
      />
      <TopicDetailsDialog
        visible={isRenaming}
        mode="rename"
        initial={{ title: summary.topic.title, subject: summary.topic.subjectLabel ?? '', directions: summary.topic.generalDirections }}
        onSubmit={(input) => void screen.saveHeader(input).finally(() => setIsRenaming(false))}
        onCancel={() => setIsRenaming(false)}
      />
      {confirmModal}
      <TopicFullNotice visible={screen.isFullNoticeOpen} onClose={screen.closeFullNotice} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  listContent: { paddingBottom: 120 },
  loading: { marginTop: 48 },
});
