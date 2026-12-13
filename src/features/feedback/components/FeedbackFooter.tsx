import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/Button';
import { color, font, space } from '@/theme/theme';

type Props = { canSend: boolean; isSending: boolean; showsMailLink: boolean; onSend: () => void; onWriteFromMailApp: () => void };

/** The pinned Send button, and, once a send found no signal, the way to write from the mail app instead. */
export function FeedbackFooter({ canSend, isSending, showsMailLink, onSend, onWriteFromMailApp }: Props) {
  return (
    <View style={styles.footer}>
      <Button label="Send to Reviewer" accessibilityLabel={isSending ? 'Sending' : 'Send to Reviewer'} onPress={onSend} isBusy={isSending} isDisabled={!canSend} />
      {showsMailLink && (
        <Pressable onPress={onWriteFromMailApp} hitSlop={8} accessibilityRole="link" style={styles.mailApp}>
          <Text style={styles.mailAppLabel}>Or write from your email app instead</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  footer: { paddingHorizontal: space.gutter, paddingTop: 12, paddingBottom: space.footerBottom, gap: 6 },
  mailApp: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  mailAppLabel: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.primary },
});
