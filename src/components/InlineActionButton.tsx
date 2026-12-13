import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon, type IconName } from '@/components/Icon';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, radius } from '@/theme/theme';

type Props = {
  label: string;
  onPress: () => void;
  icon?: IconName;
  /** Spoken instead of `label` when the label alone is unclear ("Copy your User ID"). */
  accessibilityLabel?: string;
  isDisabled?: boolean;
};

/** A small outlined action that sits beside a field or a value (Paste, Copy, Share): 44 high, the outline Button's look. */
export function InlineActionButton({ label, onPress, icon, accessibilityLabel, isDisabled = false }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: isDisabled }}
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.base, isDisabled && styles.disabled, PRESS_CLIP, IOS && pressed && !isDisabled && IOS_DIM]}
    >
      {icon && <Icon name={icon} size={16} color={color.primary} />}
      <Text style={styles.label}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { minHeight: 44, minWidth: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 14, borderRadius: radius.field, borderWidth: 1.5, borderColor: color.primary },
  disabled: { opacity: 0.45 },
  label: { fontFamily: font.eyebrow, fontSize: 13.5, color: color.primary },
});
