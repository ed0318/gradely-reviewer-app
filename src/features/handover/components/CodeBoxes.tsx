import React from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import { color, font, radius } from '@/theme/theme';

type CodeBoxesProps = { value: string; length: number; onChangeText: (value: string) => void; isEditable: boolean };

/**
 * Six boxes drawn under one field that covers them. The boxes are only a picture, hidden from screen readers;
 * the field is the one thing they find, type into and have read back. It is transparent, never `opacity: 0`
 * and never 1pt wide: iOS drops a fully transparent view from the accessibility tree, and TalkBack cannot
 * focus a 1pt one.
 */
export function CodeBoxes({ value, length, onChangeText, isEditable }: CodeBoxesProps) {
  const spokenValue = value ? `${value.split('').join(' ')}, ${value.length} of ${length} digits` : `empty, 0 of ${length} digits`;
  return (
    <View style={styles.root}>
      <View style={styles.boxes} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
        {Array.from({ length }, (_, index) => (
          <View key={index} style={[styles.box, index === value.length && styles.activeBox]}>
            <Text style={styles.digit}>{value[index] ?? ''}</Text>
          </View>
        ))}
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        keyboardType="number-pad"
        autoComplete="one-time-code"
        textContentType="oneTimeCode"
        maxLength={length}
        // The cursor always sits after the last digit. The field covers the boxes, so a tap on the first box
        // used to put the hidden cursor before every digit and Backspace then deleted nothing.
        selection={{ start: value.length, end: value.length }}
        autoFocus
        editable={isEditable}
        caretHidden
        contextMenuHidden
        underlineColorAndroid="transparent"
        selectionColor="transparent"
        accessible
        accessibilityLabel={`${length}-digit code`}
        accessibilityHint="Type the digits from the email"
        accessibilityValue={{ text: spokenValue }}
        style={styles.field}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 10 },
  boxes: { flexDirection: 'row', gap: 10 },
  box: { flex: 1, height: 58, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.field, backgroundColor: color.surface, alignItems: 'center', justifyContent: 'center' },
  activeBox: { borderColor: color.primary },
  digit: { fontFamily: font.title, fontSize: 24, color: color.ink },
  // Over the boxes, so a tap on any of them focuses it. Its own text is clear: the boxes draw the digits.
  field: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, color: 'transparent', backgroundColor: 'transparent' },
});
