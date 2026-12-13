import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';
import { FEEDBACK_MAX, FEEDBACK_PROMPTS, type FeedbackKind } from '../feedbackText';

const PROMPT_ID = 'feedbackPrompt';

type Props = { kind: FeedbackKind; message: string; onChangeMessage: (message: string) => void };

/** The box, headed by the question for the chosen kind, with the hint and the count under it. */
export function FeedbackMessageField({ kind, message, onChangeMessage }: Props) {
  return (
    <>
      <Text style={styles.label} nativeID={PROMPT_ID}>
        {FEEDBACK_PROMPTS[kind]}
      </Text>
      <TextInput
        value={message}
        onChangeText={onChangeMessage}
        multiline
        maxLength={FEEDBACK_MAX}
        textAlignVertical="top"
        placeholder="Write it the way you would say it."
        placeholderTextColor={color.inkMuted}
        style={styles.message}
        accessibilityLabelledBy={PROMPT_ID}
        accessibilityLabel={FEEDBACK_PROMPTS[kind].toLowerCase()}
      />
      <View style={styles.underBox}>
        <Text style={styles.hint}>Please leave out other people&apos;s names and personal details.</Text>
        <Text style={styles.count} maxFontSizeMultiplier={1.4}>
          {message.length} of {FEEDBACK_MAX}
        </Text>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginTop: 18, marginBottom: 8 },
  message: {
    minHeight: 150,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    borderRadius: radius.field,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    fontFamily: font.uiRegular,
    fontSize: 15,
    lineHeight: 22,
    color: color.ink,
  },
  underBox: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, marginTop: 6 },
  hint: { flex: 1, fontFamily: font.uiRegular, fontSize: 11.5, lineHeight: 16, color: color.inkMuted },
  count: { fontFamily: font.mono, fontSize: 11.5, color: color.inkMuted },
});
