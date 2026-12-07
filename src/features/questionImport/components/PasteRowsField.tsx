import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, radius, space } from '@/theme/theme';

type Props = { value: string; onChangeText: (text: string) => void; onReadPasted: () => void };

/**
 * A box for rows copied out of a sheet, and the button that reads them. The box is drawn as gradely-app's
 * LabeledInput draws it (its height, type size and line height), so the two import screens match.
 */
export function PasteRowsField({ value, onChangeText, onReadPasted }: Props) {
  return (
    <View style={styles.root}>
      <Text style={styles.fieldLabel}>OR PASTE ROWS FROM YOUR SHEET</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder="Select the cells in Excel, copy them, and paste here. Include the header row."
        placeholderTextColor={color.inkMuted}
        accessibilityLabel="Or paste rows from your sheet"
        multiline
        textAlignVertical="top"
        style={styles.field}
      />
      <Pressable
        android_ripple={RIPPLE}
        style={({ pressed }) => [styles.button, PRESS_CLIP, IOS && pressed && IOS_DIM]}
        onPress={onReadPasted}
        accessibilityRole="button"
        accessibilityLabel="Read pasted rows"
      >
        <Text style={styles.label}>Read pasted rows</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: space.section },
  fieldLabel: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  field: {
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    borderRadius: radius.field,
    minHeight: 84,
    paddingHorizontal: 16,
    paddingTop: 14,
    paddingBottom: 14,
    fontFamily: font.uiRegular,
    fontSize: 15,
    lineHeight: 21,
    color: color.ink,
  },
  button: {
    alignSelf: 'flex-start',
    minHeight: 44,
    paddingHorizontal: 18,
    borderRadius: radius.field,
    backgroundColor: color.surface,
    borderWidth: 1,
    borderColor: color.line,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  label: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.primary },
});
