import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';

/** The exam's name: what shows on Home and in Progress. */
export function ExamNameField({ value, onChangeText }: { value: string; onChangeText: (text: string) => void }) {
  return (
    <View style={styles.root}>
      <Text style={styles.label}>EXAM NAME</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        accessibilityLabel="Exam name"
        placeholder="Name this exam"
        placeholderTextColor={color.inkMuted}
        autoCapitalize="sentences"
        autoComplete="off"
        returnKeyType="done"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 8 },
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted },
  input: {
    height: 52,
    paddingHorizontal: 16,
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: color.fieldBorder,
    backgroundColor: color.surface,
    fontFamily: font.uiRegular,
    fontSize: 15,
    color: color.ink,
  },
});
