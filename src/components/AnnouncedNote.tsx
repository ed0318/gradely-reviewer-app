import { useEffect } from 'react';
import { AccessibilityInfo, Platform } from 'react-native';
import { InfoNote } from './InfoNote';
import type { IconName } from './Icon';

/** A danger note that VoiceOver reads when it appears: iOS ignores `accessibilityLiveRegion`, which is what makes Android read it. */
export function AnnouncedNote({ text, icon }: { text: string; icon: IconName }) {
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
  return <InfoNote tone="danger" icon={icon} text={text} />;
}
