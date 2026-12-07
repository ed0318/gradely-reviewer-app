import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { color, font } from '@/theme/theme';

/** One choice in a menu (gradely-app's classDetail MenuRow): an icon, a label, and whether it is the current one. */
export function MenuRow({
  icon,
  iconColor,
  label,
  labelColor,
  role = 'button',
  selected,
  hint,
  singleLine,
  onPress,
}: {
  icon: IconName;
  iconColor: string;
  label: string;
  labelColor?: string;
  role?: 'button' | 'menuitem';
  /** Set on a picker's rows; left out where the row is an action, not a choice. */
  selected?: boolean;
  hint?: string;
  singleLine?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.menuRow}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={selected === undefined ? undefined : { selected }}
      accessibilityHint={hint}
    >
      <Icon name={icon} size={19} color={iconColor} />
      <Text style={[styles.menuLabel, labelColor ? { color: labelColor } : null]} numberOfLines={singleLine ? 1 : undefined}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  menuRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 58,
    paddingHorizontal: 20,
  },
  menuLabel: { fontFamily: font.rowTitle, fontSize: 15.5, color: color.ink },
});
