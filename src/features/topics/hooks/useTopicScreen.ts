import { useCallback, useEffect, useMemo, useState, type RefObject } from 'react';
import type { FlashListRef } from '@shopify/flash-list';
import { router } from 'expo-router';
import type { TopicQuestion } from '@/db/records';
import { useCanImportTemplates } from '@/features/templates/hooks/useCanImportTemplates';
import { useTopicExport } from '@/features/questionImport/hooks/useTopicExport';
import { useQuestionDeletion } from '@/features/questions/hooks/useQuestionDeletion';
import { useSingleOpenSwipe } from '@/features/questions/hooks/useSingleOpenSwipe';
import { useTopicQuestions } from '@/features/questions/hooks/useTopicQuestions';
import { buildListEntries, type QuestionListEntry } from '@/features/questions/questionListRows';
import { useDebouncedValue } from '@/state/useDebouncedValue';
import { removeTopic, renameTopic } from '../actions';
import type { QuestionTypeFilter } from '../questionTypeFilter';
import type { TopicHeaderInput } from '../topicHeader';
import { useAddQuestion } from './useAddQuestion';
import { useQuestionTypeFilter } from './useQuestionTypeFilter';
import { useTopicSummary } from './useTopicSummary';

const SEARCH_DELAY_MS = 250;

/**
 * Everything the topic screen shows and does: the header, the searched and type-filtered list of
 * questions with section headers, swipe-to-delete with Undo, Add question,
 * Rename and Delete topic. The screen is layout around this; it owns the list's ref and hands it in,
 * so a filter change can scroll the list to its top.
 */
export function useTopicScreen(topicId: string, listRef: RefObject<FlashListRef<QuestionListEntry> | null>) {
  const summary = useTopicSummary(topicId);
  const [search, setSearch] = useState('');
  const settledSearch = useDebouncedValue(search.trim(), SEARCH_DELAY_MS);
  const questions = useTopicQuestions(topicId, settledSearch);
  const deletion = useQuestionDeletion({ onRemoved: questions.applyRemoved, onRestored: questions.applyRestored });
  const { deleteWithUndo, dismissToast } = deletion;
  const { applyHeader } = summary;
  const onRowOpening = useSingleOpenSwipe();
  const { isExporting, exportTopic } = useTopicExport(topicId);
  const typeFilter = useQuestionTypeFilter(questions, settledSearch);
  const { filter, chooseFilter, resetFilter } = typeFilter;

  // The Undo is for the list as it was: a new search or type filter closes it (the delete stays), so a restored row never lands in a list it does not belong to.
  useEffect(() => {
    dismissToast();
  }, [settledSearch, filter, dismissToast]);

  const entries = useMemo(() => buildListEntries(typeFilter.rows, questions.counts), [typeFilter.rows, questions.counts]);

  /** A new choice starts the list from its top (no animation), so the first of the new rows is the first seen. */
  const changeFilter = useCallback(
    (next: QuestionTypeFilter) => {
      chooseFilter(next);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
    },
    [chooseFilter, listRef],
  );

  /** With a type chosen the fill owns the paging; the end of the list loads nothing. */
  const { loadMore } = questions;
  const loadMoreRows = useCallback(() => {
    if (filter === 'all') void loadMore();
  }, [filter, loadMore]);

  const openQuestion = useCallback((questionId: string) => router.push({ pathname: '/question/[id]', params: { id: questionId } }), []);

  const deleteQuestion = useCallback(
    (question: TopicQuestion, number: number) => void deleteWithUndo(question, number),
    [deleteWithUndo],
  );

  /** Add question always makes a multiple-choice one: under any other type the new row would not show. */
  const showNewQuestion = useCallback(() => {
    if (filter !== 'all' && filter !== 'multiple') resetFilter();
  }, [filter, resetFilter]);
  const { isAdding, addQuestion, isFullNoticeOpen, closeFullNotice } = useAddQuestion(topicId, showNewQuestion);

  const makeExam = useCallback(() => router.push({ pathname: '/exam/new', params: { topicId } }), [topicId]);

  const studyWithFlashcards = useCallback(() => router.push({ pathname: '/topic/[id]/flashcards', params: { id: topicId } }), [topicId]);
  /** Progress picks this topic once, then clears the param (`useProgressTopicLink`). */
  const seeProgress = useCallback(() => router.navigate({ pathname: '/(tabs)/progress', params: { topicId } }), [topicId]);
  const importQuestions = useCallback(() => router.push({ pathname: '/topic/[id]/import', params: { id: topicId } }), [topicId]);

  const canImportTemplates = useCanImportTemplates();
  const importFromTemplates = useCallback(() => router.push({ pathname: '/topic/[id]/templates', params: { id: topicId } }), [topicId]);

  const saveHeader = useCallback(
    async (input: TopicHeaderInput) => {
      try {
        const isSaved = await renameTopic(topicId, input);
        if (isSaved) applyHeader({ title: input.title.trim(), subjectLabel: input.subject.trim() || null, generalDirections: input.directions.trim() });
        return isSaved;
      } catch (error) {
        console.warn('[reviewer] topic not renamed', error);
        return false;
      }
    },
    [topicId, applyHeader],
  );

  /** Leaves the screen, then deletes: the screen behind must not flash a topic that is going. */
  const deleteTopicAndLeave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/(tabs)/topics');
    void removeTopic(topicId).catch((error: unknown) => console.warn('[reviewer] topic not deleted', error));
  }, [topicId]);

  return {
    summary: summary.state,
    retrySummary: summary.retry,
    questions,
    entries,
    typeFilter,
    changeFilter,
    loadMoreRows,
    isSearching: settledSearch !== '',
    setSearch,
    deletion,
    onRowOpening,
    isAdding,
    isFullNoticeOpen,
    closeFullNotice,
    openQuestion,
    deleteQuestion,
    addQuestion,
    makeExam,
    studyWithFlashcards,
    seeProgress,
    importQuestions,
    /** Undefined for level Other, which has no templates: the entries are then left out. */
    importFromTemplates: canImportTemplates ? importFromTemplates : undefined,
    isExporting,
    exportTopic,
    saveHeader,
    deleteTopicAndLeave,
  };
}
