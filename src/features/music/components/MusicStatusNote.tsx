import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, View } from 'react-native';
import { Note } from '@/components/Note';
import type { MusicStatus } from '../hooks/useMusicScreen';

/** The status slot: always mounted, a polite live region, one Note at a time, cleared by its OK. */
export function MusicStatusNote({ message, onClear }: { message: MusicStatus; onClear: () => void }) {
  useEffect(() => {
    if (message && Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(message.lines.join('. '));
  }, [message]);
  return (
    <View accessibilityLiveRegion="polite" style={{ marginBottom: message ? 12 : 0 }}>
      {message ? <Note tone={message.tone} icon={message.tone === 'warn' ? 'warning' : 'check'} text={message.lines.join('\n')} actions={[{ label: 'OK', onPress: onClear }]} /> : null}
    </View>
  );
}
