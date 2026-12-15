import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, View } from 'react-native';
import { InfoNote } from '@/components/InfoNote';
import { space } from '@/theme/theme';

/** A neutral note that a screen reader says when it appears: a live region for Android, an announcement for iOS (which ignores live regions). */
export function SpokenInfoNote({ text }: { text: string }) {
  useEffect(() => {
    if (Platform.OS === 'ios') AccessibilityInfo.announceForAccessibility(text);
  }, [text]);
  return (
    <View accessibilityLiveRegion="polite" style={styles.root}>
      <InfoNote icon="info" text={text} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginBottom: space.gap },
});
