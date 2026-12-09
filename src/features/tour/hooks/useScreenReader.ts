import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

/** Whether VoiceOver or TalkBack is on. The spotlight's dim means nothing to it, so the card reads the hint instead. */
export function useScreenReader(): boolean {
  const [isOn, setIsOn] = useState(false);
  useEffect(() => {
    let isMounted = true;
    void AccessibilityInfo.isScreenReaderEnabled().then((enabled) => {
      if (isMounted) setIsOn(enabled);
    });
    const subscription = AccessibilityInfo.addEventListener('screenReaderChanged', setIsOn);
    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);
  return isOn;
}
