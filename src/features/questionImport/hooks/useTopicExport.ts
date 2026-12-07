import { useCallback, useRef, useState } from 'react';
import { AccessibilityInfo, Alert } from 'react-native';
import { useIsMountedRef } from '@/state/useIsMountedRef';
import { shareTopicQuestions } from '../actions';
import { ANNOUNCE_EXPORTING, EXPORT_NOTICE } from '../exportMessages';

/**
 * Exporting a topic's questions from the topic screen: one tap makes the file and opens the share sheet.
 * A second tap while it is working does nothing, and nothing is shown once the screen has closed. A
 * dismissed share sheet says nothing.
 */
export function useTopicExport(topicId: string) {
  const isMountedRef = useIsMountedRef();
  const isExportingRef = useRef(false);
  const [isExporting, setIsExporting] = useState(false);

  const exportTopic = useCallback(() => {
    if (isExportingRef.current) return;
    isExportingRef.current = true;
    setIsExporting(true);
    AccessibilityInfo.announceForAccessibility(ANNOUNCE_EXPORTING);

    const tell = (title: string, message: string) => {
      if (isMountedRef.current) Alert.alert(title, message);
    };
    void shareTopicQuestions(topicId)
      .then((result) => {
        if (result === 'unavailable') tell(EXPORT_NOTICE.title, EXPORT_NOTICE.unavailable);
        else if (result === 'empty') tell(EXPORT_NOTICE.title, EXPORT_NOTICE.empty);
        else if (result === 'missing') tell(EXPORT_NOTICE.missingTitle, EXPORT_NOTICE.missing);
      })
      .catch((error: unknown) => {
        console.warn('[reviewer] questions not exported', error);
        tell(EXPORT_NOTICE.title, EXPORT_NOTICE.failed);
      })
      .finally(() => {
        isExportingRef.current = false;
        if (isMountedRef.current) setIsExporting(false);
      });
  }, [topicId, isMountedRef]);

  return { isExporting, exportTopic };
}
