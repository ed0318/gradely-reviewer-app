import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/**
 * Guards a control that pushes a screen: a quick second tap, made before the push has moved this screen out of
 * front, does nothing. The guard lifts when the screen is in front again (Back from what was opened).
 */
export function useOpenOnce(): (open: () => void) => void {
  const isOpeningRef = useRef(false);
  useFocusEffect(
    useCallback(() => {
      isOpeningRef.current = false;
    }, []),
  );
  return useCallback((open: () => void) => {
    if (isOpeningRef.current) return;
    isOpeningRef.current = true;
    open();
  }, []);
}
