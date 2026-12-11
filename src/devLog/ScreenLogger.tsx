import { useEffect } from 'react';
import { usePathname, useSegments } from 'expo-router';
import { logScreen } from './screenLog';

/**
 * Dev-only, drawn once from the root layout (and only when `__DEV__`, so a release
 * build never subscribes to navigation): prints `[screen] <name>` each time the open
 * route changes. No screen file needs a hook of its own.
 */
export function ScreenLogger() {
  const pathname = usePathname();
  const segments: readonly string[] = useSegments();
  const segmentsKey = segments.join('/');
  useEffect(() => {
    logScreen(segmentsKey === '' ? [] : segmentsKey.split('/'), pathname);
  }, [pathname, segmentsKey]);
  return null;
}
