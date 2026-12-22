import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';
import { ANNOUNCE_TOPIC_GONE, describeImportDone } from '@/features/questionImport/importMessages';
import { TOPIC_FULL_LINE, describeTooManyPicked } from '@/features/questions/topicLimitWords';
import { findTopicRoomLeft } from '@/lib/pointUnits';
import { useLocalQuery } from '@/lib/query';
import { importTemplateQuestions } from '../templateImportActions';
import { readTopicQuestionKeys, topicQuestionKeysKey } from '../templateImportQueries';
import { buildTemplateItemKey } from '../templateQuestions';
import { TEMPLATE_IMPORT_WORDS } from '../templateImportWords';
import { buildTemplatePickerRows } from '../templatePickerRows';
import { findSubjectTemplates } from '../templateCatalog';
import { parseGradeParam } from '../gradeRouteParam';

/**
 * Everything the question screen holds and does: the subject's sets, what is ticked and opened, the ids the topic already has
 * (read on every mount, so a delete or an Undo is seen), and the import. Ticks are not kept after the screen closes.
 *
 * A topic holds at most 100 questions: any ticks are allowed, but more than the topic has room for turns Import off and `limitNote` says
 * how many to untick (or that the topic is full). The write counts again; if the topic filled meanwhile the ticks stay and the note shows.
 *
 * `gradeParam` is the screen's `grade` route param: with a valid grade only the sets that cover it are listed, and Select all, the ticks and the Import
 * count act on those. A known subject with no set in that grade is `no_grade_sets`.
 *
 * One write at a time: a second tap while one is out does nothing, the ticks are frozen while it runs, and after a good write the guard stays up until the screen
 * leaves. A failed write keeps the ticks. Nothing sets state or navigates once the screen has closed.
 */
export function useTemplateQuestionPicker(topicId: string, topicTitle: string, subjectKey: string, gradeParam?: string | string[]) {
  const grade = parseGradeParam(gradeParam);
  const found = useMemo(() => findSubjectTemplates(subjectKey, grade), [subjectKey, grade]);
  const templates = useMemo(() => found?.templates ?? [], [found]);
  const idsQuery = useLocalQuery({ queryKey: topicQuestionKeysKey(topicId), queryFn: () => readTopicQuestionKeys(topicId) });
  const [tickedIds, setTickedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [expandedIds, setExpandedIds] = useState<ReadonlySet<string>>(() => new Set());
  const [isImporting, setIsImporting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isTopicGone, setIsTopicGone] = useState(false);
  const isMountedRef = useRef(true);
  const isImportingRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /** Every question of the subject, in the catalogue's order. */
  const allItems = useMemo(() => templates.flatMap((template) => template.items), [templates]);
  /** The template questions the topic already holds: found by content (type, wording, choice texts), however they got there. */
  const alreadyInIds = useMemo<ReadonlySet<string>>(() => {
    const held = new Set(idsQuery.data ?? []);
    return new Set(allItems.filter((item) => held.has(buildTemplateItemKey(item))).map((item) => item.id));
  }, [idsQuery.data, allItems]);
  const openItems = useMemo(() => allItems.filter((item) => !alreadyInIds.has(item.id)), [allItems, alreadyInIds]);
  const selectedItems = useMemo(() => openItems.filter((item) => tickedIds.has(item.id)), [openItems, tickedIds]);
  const selectedCount = selectedItems.length;
  const hasNothingLeft = openItems.length === 0;
  const isAllSelected = !hasNothingLeft && selectedCount === openItems.length;
  const heldCount = idsQuery.data?.length ?? 0;
  const roomLeft = findTopicRoomLeft(heldCount);
  const isOverLimit = selectedCount > roomLeft;
  const limitNote = roomLeft === 0 ? TOPIC_FULL_LINE : isOverLimit ? describeTooManyPicked(selectedCount, roomLeft) : null;

  const rows = useMemo(() => buildTemplatePickerRows(templates, { tickedIds, alreadyInIds, expandedIds }), [templates, tickedIds, alreadyInIds, expandedIds]);

  const hasReadFailed = idsQuery.error !== null || idsQuery.lastFailure !== null;
  const status: 'unknown' | 'no_grade_sets' | 'loading' | 'read_failed' | 'ready' =
    found === null ? 'unknown' : found.templates.length === 0 ? 'no_grade_sets' : idsQuery.data !== undefined ? 'ready' : hasReadFailed && !idsQuery.isFetching ? 'read_failed' : 'loading';

  const refetchHeld = idsQuery.refetch;

  const toggleQuestion = useCallback(
    (itemId: string) => {
      if (isImportingRef.current || alreadyInIds.has(itemId)) return;
      setTickedIds((held) => {
        const next = new Set(held);
        if (!next.delete(itemId)) next.add(itemId);
        return next;
      });
    },
    [alreadyInIds],
  );

  /** None or some ticked: tick the rest of the set. All ticked: clear it. Questions already in are never touched. */
  const toggleSet = useCallback(
    (templateId: string) => {
      if (isImportingRef.current) return;
      const template = templates.find((entry) => entry.id === templateId);
      if (!template) return;
      const ids = template.items.filter((item) => !alreadyInIds.has(item.id)).map((item) => item.id);
      if (ids.length === 0) return;
      setTickedIds((held) => {
        const next = new Set(held);
        if (ids.every((id) => held.has(id))) ids.forEach((id) => next.delete(id));
        else ids.forEach((id) => next.add(id));
        return next;
      });
    },
    [templates, alreadyInIds],
  );

  const toggleExpanded = useCallback((templateId: string) => {
    setExpandedIds((held) => {
      const next = new Set(held);
      if (!next.delete(templateId)) next.add(templateId);
      return next;
    });
  }, []);

  /** Select all ticks every question not yet in the topic; once they all are, it clears them. */
  const toggleAll = useCallback(() => {
    if (isImportingRef.current) return;
    if (isAllSelected) setTickedIds(new Set());
    else setTickedIds(new Set(openItems.map((item) => item.id)));
  }, [isAllSelected, openItems]);

  const importSelected = useCallback(async () => {
    if (isImportingRef.current || status !== 'ready' || selectedItems.length === 0 || isOverLimit) return;
    isImportingRef.current = true;
    setNotice(null);
    setIsImporting(true);
    let isDone = false;
    try {
      const result = await importTemplateQuestions(topicId, selectedItems);
      if (result.status === 'missing') {
        if (isMountedRef.current) {
          setIsTopicGone(true);
          AccessibilityInfo.announceForAccessibility(ANNOUNCE_TOPIC_GONE);
        }
        return;
      }
      if (result.status === 'full') {
        // The topic filled since this screen read it: nothing was written. Read again, so the note shows how much room is left.
        if (isMountedRef.current) AccessibilityInfo.announceForAccessibility(TOPIC_FULL_LINE);
        void refetchHeld();
        return;
      }
      isDone = true;
      AccessibilityInfo.announceForAccessibility(describeImportDone(result.count, topicTitle));
      if (isMountedRef.current) router.dismissTo({ pathname: '/topic/[id]', params: { id: topicId } });
    } catch (error) {
      console.warn('[reviewer] template questions not imported', error);
      if (isMountedRef.current) {
        setNotice(TEMPLATE_IMPORT_WORDS.questions.writeFailed);
        AccessibilityInfo.announceForAccessibility(TEMPLATE_IMPORT_WORDS.questions.writeFailed);
      }
    } finally {
      // After a good write the guard stays up: the screen is leaving, and a late second tap must not write again.
      if (!isDone) {
        isImportingRef.current = false;
        if (isMountedRef.current) setIsImporting(false);
      }
    }
  }, [status, selectedItems, isOverLimit, refetchHeld, topicId, topicTitle]);

  return {
    status,
    subjectName: found?.subject ?? '',
    grade,
    rows,
    selectedCount,
    hasNothingLeft,
    isAllSelected,
    isOverLimit,
    limitNote,
    isImporting,
    notice,
    isTopicGone,
    retryRead: idsQuery.refetch,
    toggleQuestion,
    toggleSet,
    toggleExpanded,
    toggleAll,
    importSelected,
  };
}
