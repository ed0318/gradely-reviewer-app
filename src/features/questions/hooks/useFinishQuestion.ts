import { useCallback, useEffect, useRef, useState } from 'react';
import { QUESTION_SAVE_ERROR, didSaveFail } from '../nextQuestionPlan';

/**
 * Done: writes whatever is still waiting, then leaves. If that save fails the screen stays and says so, so the typing is
 * not left behind unsaved. A second tap while it works does nothing.
 */
export function useFinishQuestion(flush: () => Promise<unknown>, leave: () => void) {
  const [isFinishing, setIsFinishing] = useState(false);
  const [errorText, setErrorText] = useState<string | null>(null);
  const isFinishingRef = useRef(false);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const finish = useCallback(async () => {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;
    setIsFinishing(true);
    setErrorText(null);
    try {
      if (didSaveFail(await flush())) {
        if (isMountedRef.current) setErrorText(QUESTION_SAVE_ERROR);
        return;
      }
      leave();
    } finally {
      isFinishingRef.current = false;
      if (isMountedRef.current) setIsFinishing(false);
    }
  }, [flush, leave]);

  return { isFinishing, errorText, finish };
}
