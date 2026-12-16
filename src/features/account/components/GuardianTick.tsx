import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font } from '@/theme/theme';

type Props = { isTicked: boolean; isDisabled: boolean; onToggle: () => void };

/** The required, unticked "My parent or guardian agrees" box for ages 11 and 12. The server keeps only that it was ticked, and when. */
export function GuardianTick({ isTicked, isDisabled, onToggle }: Props) {
  return (
    <Pressable
      onPress={onToggle}
      disabled={isDisabled}
      accessibilityRole="checkbox"
      accessibilityLabel="My parent or guardian agrees, checkbox"
      accessibilityState={{ checked: isTicked, disabled: isDisabled }}
      hitSlop={8}
      style={styles.row}
    >
      <Icon name={isTicked ? 'checkOn' : 'checkOff'} size={24} color={isTicked ? color.primary : color.inkMuted} />
      <Text style={styles.label}>My parent or guardian agrees</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  label: { flex: 1, fontFamily: font.uiRegular, fontSize: 14, color: color.ink },
});
