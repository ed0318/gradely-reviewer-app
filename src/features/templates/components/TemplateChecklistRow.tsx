import React, { memo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, space } from '@/theme/theme';

type Props = {
  id: string;
  number: number;
  text: string;
  isTicked: boolean;
  /** Already in the person's topic: shown ticked and cannot be changed. */
  isAlreadyIn: boolean;
  onToggle: (id: string) => void;
};

/** One template question in the checklist: a tick box, its number and its words. */
export const TemplateChecklistRow = memo(function TemplateChecklistRow({ id, number, text, isTicked, isAlreadyIn, onToggle }: Props) {
  const isOn = isTicked || isAlreadyIn;
  return (
    <Pressable
      onPress={() => onToggle(id)}
      disabled={isAlreadyIn}
      accessibilityRole="checkbox"
      accessibilityState={{ checked: isOn, disabled: isAlreadyIn }}
      accessibilityLabel={`Question ${number}: ${text}${isAlreadyIn ? '. Already in your topic' : ''}`}
      style={styles.row}
    >
      <View style={isAlreadyIn && styles.tickAlreadyIn}>
        <Icon name={isOn ? 'checkOn' : 'checkOff'} size={24} color={isAlreadyIn ? color.inkMuted : isOn ? color.primary : color.inkMuted} />
      </View>
      <Text style={styles.number}>{number}</Text>
      <View style={styles.body}>
        <Text style={styles.text}>{text}</Text>
        {isAlreadyIn && <Text style={styles.note}>Already in your topic</Text>}
      </View>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56, paddingHorizontal: space.gutter, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: color.rule, backgroundColor: color.surface },
  // Only the tick is dimmed: the words keep full strength, so the note stays 4.5:1 or better.
  tickAlreadyIn: { opacity: 0.7 },
  number: { width: 26, fontFamily: font.monoStrong, fontSize: 13, color: color.inkMuted },
  body: { flex: 1, minWidth: 0, gap: 2 },
  text: { fontFamily: font.uiRegular, fontSize: 15, lineHeight: 21, color: color.ink },
  note: { fontFamily: font.uiRegular, fontSize: 12, color: color.inkMuted },
});
