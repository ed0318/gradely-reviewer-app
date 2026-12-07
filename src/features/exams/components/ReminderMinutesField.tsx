import React from 'react';
import { StyleSheet, Text, TextInput, View, type StyleProp, type ViewStyle } from 'react-native';
import { color, font, radius } from '@/theme/theme';

type Props = { value: string; onChangeText: (text: string) => void; style?: StyleProp<ViewStyle> };

/** "Remind me" in whole minutes before the exam, typed. Left empty for no reminder. */
export function ReminderMinutesField({ value, onChangeText, style }: Props) {
  return (
    <View style={style}>
      <Text style={styles.label}>REMIND ME</Text>
      <View style={styles.box}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          keyboardType="number-pad"
          inputMode="numeric"
          returnKeyType="done"
          maxLength={4}
          placeholder="0 to start on time"
          placeholderTextColor={color.inkMuted}
          accessibilityLabel="Minutes before the exam to remind you"
          style={styles.input}
        />
        <Text style={styles.unit}>min before</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 10.5, letterSpacing: 1.1, color: color.inkMuted, marginBottom: 8 },
  box: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.fieldBorder, backgroundColor: color.surface },
  input: { flex: 1, minWidth: 0, height: 50, padding: 0, fontFamily: font.uiRegular, fontSize: 15, color: color.ink },
  unit: { fontFamily: font.uiRegular, fontSize: 12.5, color: color.inkMuted },
});
