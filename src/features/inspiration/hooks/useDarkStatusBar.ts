import { useEffect } from 'react';
import { setStatusBarStyle } from 'expo-status-bar';
import { ACTIVE_THEME, HEADER_TONE } from '@/theme/seasons';

/** What the season's header wants (light icons on a dark header), as `useHeaderStatusBar` sets it. */
const HEADER_STATUS_BAR = HEADER_TONE[ACTIVE_THEME] === 'dark' ? 'light' : 'dark';

/**
 * The daily card is cream: dark status bar icons while it shows, even when the screen under it set light ones for a
 * dark season header. When it goes, the bar goes back to what that header wants (the same in the classic book).
 */
export function useDarkStatusBar(): void {
  useEffect(() => {
    setStatusBarStyle('dark');
    return () => setStatusBarStyle(HEADER_STATUS_BAR);
  }, []);
}
