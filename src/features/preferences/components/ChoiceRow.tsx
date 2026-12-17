import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';

type Props = { label: string; hint?: string; isPicked: boolean; onPick: () => void };

/** One single-choice row: a ruled box, the picked one outlined in navy with a filled radio (as a point pack row). */
export function ChoiceRow({ label, hint, isPicked, onPick }: Props) {
  return (
    <Pressable
      onPress={onPick}
      accessibilityRole="radio"
      accessibilityState={{ checked: isPicked }}
      accessibilityLabel={hint ? `${label}, ${hint}` : label}
      style={[styles.row, isPicked && styles.rowPicked]}
    >
      <View style={[styles.radio, isPicked && styles.radioOn]}>{isPicked && <Icon name="check" size={14} color={color.onPrimary} />}</View>
      <View style={styles.words}>
        <Text style={styles.label}>{label}</Text>
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingVertical: 11, paddingHorizontal: 16, borderRadius: radius.field, borderWidth: 1, borderColor: color.line, backgroundColor: color.surface },
  rowPicked: { borderColor: color.primary },
  radio: { width: 22, height: 22, borderRadius: radius.pill, borderWidth: 1.5, borderColor: color.chevron, alignItems: 'center', justifyContent: 'center' },
  radioOn: { backgroundColor: color.primary, borderWidth: 0 },
  words: { flex: 1, minWidth: 0 },
  label: { fontFamily: font.rowTitle, fontSize: 15, color: color.ink },
  hint: { fontFamily: font.rowSubtitle, fontSize: 12.5, color: color.inkMuted, marginTop: 2 },
});
