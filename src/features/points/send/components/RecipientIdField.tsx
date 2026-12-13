import React from 'react';
import { StyleSheet, TextInput, View } from 'react-native';
import { InlineActionButton } from '@/components/InlineActionButton';
import { color, font, radius } from '@/theme/theme';
import { PASTE_ACCESSIBILITY_LABEL, PASTE_EMPTY_NOTE, PASTE_LABEL, RECIPIENT_ID_HELP, RECIPIENT_ID_LABEL, RECIPIENT_ID_PLACEHOLDER } from '../sendWords';
import { useClipboardRecipientId } from '../useClipboardRecipientId';
import { SendField } from './SendField';

type Props = {
  value: string;
  /** The inline error, already in words; null when there is none. */
  error: string | null;
  isLocked: boolean;
  onChangeText: (text: string) => void;
  onPasteText: (text: string) => void;
  onBlur: () => void;
  onSubmitEditing: () => void;
};

/**
 * The friend's User ID: a mono-face box (so 0/O and 1/l/I can be told apart) and Paste.
 * No `maxLength`, so a pasted ID with spaces is trimmed instead of cut. Capital and small
 * letters count, so autocapitalize, autocorrect and autofill are all off.
 */
export function RecipientIdField({ value, error, isLocked, onChangeText, onPasteText, onBlur, onSubmitEditing }: Props) {
  const { paste, isEmptyNoteShown, clearEmptyNote } = useClipboardRecipientId(onPasteText);
  const handleChangeText = (text: string) => {
    clearEmptyNote();
    onChangeText(text);
  };

  return (
    <SendField label={RECIPIENT_ID_LABEL} help={isEmptyNoteShown ? PASTE_EMPTY_NOTE : RECIPIENT_ID_HELP} error={error}>
      <View style={styles.row}>
        <TextInput
          value={value}
          onChangeText={handleChangeText}
          onBlur={onBlur}
          onSubmitEditing={onSubmitEditing}
          editable={!isLocked}
          placeholder={RECIPIENT_ID_PLACEHOLDER}
          placeholderTextColor={color.inkMuted}
          keyboardType="default"
          autoCapitalize="none"
          autoCorrect={false}
          spellCheck={false}
          autoComplete="off"
          importantForAutofill="no"
          returnKeyType="next"
          accessibilityLabel={RECIPIENT_ID_LABEL}
          style={[styles.input, !!error && styles.inputError, isLocked && styles.dimmed]}
        />
        <InlineActionButton label={PASTE_LABEL} icon="assignment" accessibilityLabel={PASTE_ACCESSIBILITY_LABEL} onPress={paste} isDisabled={isLocked} />
      </View>
    </SendField>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  input: { flex: 1, minWidth: 0, height: 52, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.surface, fontFamily: font.mono, fontSize: 15, color: color.ink },
  inputError: { borderColor: color.rust, borderWidth: 1.5 },
  dimmed: { opacity: 0.5 },
});
