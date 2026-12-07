import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { ACTIVE_THEME, HEADER_TONE } from '@/theme/seasons';

/** Light icons on a dark header, dark icons on a light one. */
const HEADER_STATUS_BAR = HEADER_TONE[ACTIVE_THEME] === 'dark' ? 'light' : 'dark';

/**
 * Keeps the status bar icons readable on the season's header while the screen
 * drawing it is in front. The root layout draws dark icons; the moment this
 * screen is not in front (a screen pushed over it, the camera) they go back, so
 * a dark header never leaves light icons on a white screen. In the classic book
 * the two are the same and nothing changes. `active` is off for a screen that
 * decides at render time not to draw the season's header (a wide tablet).
 */
export function useHeaderStatusBar(active = true): void {
  useFocusEffect(
    useCallback(() => {
      if (!active) return undefined;
      setStatusBarStyle(HEADER_STATUS_BAR);
      return () => setStatusBarStyle('dark');
    }, [active]),
  );
}
