import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { color, font } from '@/theme/theme';
import { EMAIL_VERIFICATION_COPY } from '../emailVerificationCopy';

type ResendCodeRowProps = { onPress: () => void; isSending: boolean; isDisabled: boolean };

/** "Send a new code", with a spinner while it goes. A 44 pt target. */
export function ResendCodeRow({ onPress, isSending, isDisabled }: ResendCodeRowProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={EMAIL_VERIFICATION_COPY.resendLabel}
      accessibilityState={{ disabled: isSending || isDisabled, busy: isSending }}
      onPress={onPress}
      disabled={isSending || isDisabled}
      style={styles.row}
    >
      {isSending && <ActivityIndicator size="small" color={color.primary} />}
      <Text style={styles.label}>{isSending ? EMAIL_VERIFICATION_COPY.resendingLabel : EMAIL_VERIFICATION_COPY.resendLabel}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, marginTop: 8, alignSelf: 'flex-start' },
  label: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.primary },
});
