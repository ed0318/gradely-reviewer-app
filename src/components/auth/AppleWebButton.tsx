import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { font, radius } from '@/theme/theme';
import { AppleMark } from './AppleMark';

type Props = {
  onPress: () => void;
  /** A sign-in is running: the button is dimmed and does nothing. */
  busy: boolean;
};

/**
 * "Continue with Apple" for Android: Apple's web-button look (black, white
 * logo and wording), at the size and corner radius of the Google button above
 * it. iPhone uses Apple's native button instead.
 */
export function AppleWebButton({ onPress, busy }: Props) {
  return (
    <Pressable
      style={[styles.button, busy && styles.dimmed]}
      disabled={busy}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Continue with Apple"
      accessibilityHint="Opens Apple's page in your browser."
      accessibilityState={{ disabled: busy, busy }}
    >
      <AppleMark size={20} />
      <Text style={styles.label}>Continue with Apple</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 50,
    borderRadius: radius.field,
    backgroundColor: '#000000',
  },
  dimmed: { opacity: 0.45 },
  // The same type as the Google button, so the two read as equals.
  label: { fontFamily: font.ui, fontSize: 19, color: '#FFFFFF' },
});
