import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { color, font } from '@/theme/theme';

/**
 * "Show all" at the right of a Home section's eyebrow: opens the whole list that section is the first few of.
 * `disabled` is for a section with nothing in it yet: same words and name, the same blue at 0.45 opacity like a dimmed button, and it does nothing; the screen reader says it is dimmed.
 */
export function ShowAllLink({ onPress, accessibilityLabel, disabled = false }: { onPress: () => void; accessibilityLabel: string; disabled?: boolean }) {
  return (
    <Pressable
      onPress={disabled ? undefined : onPress}
      disabled={disabled}
      hitSlop={14}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
    >
      <Text style={[styles.label, disabled && styles.labelDisabled]}>Show all</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontFamily: font.eyebrow, fontSize: 13, color: color.primary },
  labelDisabled: { opacity: 0.45 },
});
