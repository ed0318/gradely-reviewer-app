import { useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, type Text } from 'react-native';

/** Moves the screen reader to a step's heading when the step opens (a short wait lets the step finish drawing). */
export function useFocusHeadingOnMount() {
  const headingRef = useRef<Text>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const handle = findNodeHandle(headingRef.current);
      if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle);
    }, 300);
    return () => clearTimeout(timer);
  }, []);
  return headingRef;
}
