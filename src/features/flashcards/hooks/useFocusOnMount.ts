import { useEffect, useRef } from 'react';
import { AccessibilityInfo, findNodeHandle, type View } from 'react-native';

/** Moves the screen reader to the element when it appears (a short wait lets it finish drawing). */
export function useFocusOnMount() {
  const elementRef = useRef<View>(null);
  useEffect(() => {
    const timer = setTimeout(() => {
      const handle = findNodeHandle(elementRef.current);
      if (handle !== null) AccessibilityInfo.setAccessibilityFocus(handle);
    }, 300);
    return () => clearTimeout(timer);
  }, []);
  return elementRef;
}
