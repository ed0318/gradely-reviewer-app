import { useEffect } from 'react';
import { useIsFocused } from 'expo-router';

/**
 * Whether the exam clock should be counting: only while this screen is in front and no dialog holds it. When another
 * screen is pushed over the exam (a notice, say) the clock stops and the time so far is saved, the same as when the app
 * goes to the background. On return the clock restarts from the saved seconds, so the time away is never counted.
 */
export function useIsExamClockRunning(isHeldByDialog: boolean, saveProgress: () => void): boolean {
  const isFocused = useIsFocused();
  useEffect(() => {
    if (!isFocused) saveProgress();
  }, [isFocused, saveProgress]);
  return isFocused && !isHeldByDialog;
}
