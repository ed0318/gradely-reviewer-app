import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/**
 * True while the app is in the background. Unlike `useIsAppActive`, a brief `inactive` (the notification shade,
 * Control Center) does not count: music keeps playing through it, and a phone call pauses it by itself.
 * The listener is removed on unmount.
 */
export function useIsAppInBackground(): boolean {
  const [isInBackground, setIsInBackground] = useState(AppState.currentState === 'background');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') setIsInBackground(true);
      else if (state === 'active') setIsInBackground(false);
    });
    return () => subscription.remove();
  }, []);
  return isInBackground;
}
