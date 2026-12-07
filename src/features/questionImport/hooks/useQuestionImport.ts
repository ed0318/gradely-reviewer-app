import { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import { router } from 'expo-router';
import { importQuestionsIntoTopic, shareQuestionTemplate } from '../actions';
import { devicePickerPorts } from '../devicePickerPorts';
import { ANNOUNCE_READING, ANNOUNCE_TOPIC_GONE, IMPORT_NOTICE, describeImportDone, describeReadResult } from '../importMessages';
import { MAX_IMPORT_QUESTIONS } from '../importLimits';
import { pickQuestionFile } from '../pickQuestionFile';
import { parseQuestionText, type ParsedQuestions } from '../questionSheet';

const PASTED_SOURCE = 'Pasted rows';

/**
 * Everything the import screen holds and does: choose a file, download the template, read pasted rows and
 * add the result to the topic. The screen is layout around this.
 *
 * Nothing sets state after the screen has closed, and a write that was already started still finishes
 * (or rolls back whole) on its own. `showResult` scrolls to what a read produced (see `useRevealOnRead`).
 */
export function useQuestionImport(topicId: string, topicTitle: string, showResult: () => void) {
  const [parsed, setParsed] = useState<ParsedQuestions | null>(null);
  const [source, setSource] = useState('');
  const [pasted, setPasted] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [isReading, setIsReading] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isTopicGone, setIsTopicGone] = useState(false);
  const isMountedRef = useRef(true);
  const isReadingRef = useRef(false);
  const isCommittingRef = useRef(false);
  const isSharingTemplateRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  /** Shows what a read produced, scrolls to it and says it aloud. Does nothing once the screen has closed. */
  const showOutcome = useCallback(
    (outcome: { notice: string } | { parsed: ParsedQuestions; source: string }) => {
      if (!isMountedRef.current) return;
      if ('notice' in outcome) {
        setNotice(outcome.notice);
        AccessibilityInfo.announceForAccessibility(outcome.notice);
      } else {
        setNotice(null);
        setParsed(outcome.parsed);
        setSource(outcome.source);
        AccessibilityInfo.announceForAccessibility(describeReadResult(outcome.parsed));
      }
      showResult();
    },
    [showResult],
  );

  const chooseFile = useCallback(async () => {
    if (isReadingRef.current) return;
    isReadingRef.current = true;
    setNotice(null);
    setIsReading(true);
    AccessibilityInfo.announceForAccessibility(ANNOUNCE_READING);
    try {
      const outcome = await pickQuestionFile(devicePickerPorts);
      if (outcome.kind === 'notice') showOutcome({ notice: outcome.message });
      else if (outcome.kind === 'read') showOutcome({ parsed: outcome.parsed, source: outcome.name });
    } finally {
      isReadingRef.current = false;
      if (isMountedRef.current) setIsReading(false);
    }
  }, [showOutcome]);

  const readPasted = useCallback(() => {
    if (!pasted.trim()) {
      showOutcome({ notice: IMPORT_NOTICE.pasteEmpty });
      return;
    }
    showOutcome({ parsed: parseQuestionText(pasted), source: PASTED_SOURCE });
  }, [pasted, showOutcome]);

  const downloadTemplate = useCallback(async () => {
    if (isSharingTemplateRef.current) return;
    isSharingTemplateRef.current = true;
    setNotice(null);
    try {
      if ((await shareQuestionTemplate()) === 'unavailable') showOutcome({ notice: IMPORT_NOTICE.templateUnavailable });
    } catch {
      showOutcome({ notice: IMPORT_NOTICE.templateFailed });
    } finally {
      isSharingTemplateRef.current = false;
    }
  }, [showOutcome]);

  const commit = useCallback(async () => {
    if (isCommittingRef.current || !parsed || parsed.questions.length === 0) return;
    isCommittingRef.current = true;
    setNotice(null);
    setIsSaving(true);
    try {
      const result = await importQuestionsIntoTopic(topicId, parsed);
      if (result.status === 'missing') {
        if (isMountedRef.current) {
          setIsTopicGone(true);
          AccessibilityInfo.announceForAccessibility(ANNOUNCE_TOPIC_GONE);
        }
        return;
      }
      AccessibilityInfo.announceForAccessibility(describeImportDone(result.count, topicTitle));
      if (isMountedRef.current) router.back();
    } catch (error) {
      console.warn('[reviewer] questions not imported', error);
      if (isMountedRef.current) {
        setNotice(IMPORT_NOTICE.saveFailed);
        AccessibilityInfo.announceForAccessibility(IMPORT_NOTICE.saveFailed);
        showResult();
      }
    } finally {
      isCommittingRef.current = false;
      if (isMountedRef.current) setIsSaving(false);
    }
  }, [parsed, topicId, topicTitle, showResult]);

  return {
    parsed,
    source,
    pasted,
    setPasted,
    notice,
    isReading,
    isSaving,
    isTopicGone,
    landingCount: Math.min(parsed?.questions.length ?? 0, MAX_IMPORT_QUESTIONS),
    chooseFile,
    readPasted,
    downloadTemplate,
    commit,
  };
}
