import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { Icon } from '@/components/Icon';
import { color, font, radius } from '@/theme/theme';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';

type Props = {
  label: string;
  direction: 'previous' | 'next';
  isDisabled: boolean;
  onPress: () => void;
  /** What a screen reader says. Defaults to the label and "page". */
  accessibilityLabel?: string;
};

/** "Prev" or "Next" with its chevron: 48 pt tall, greyed out when there is no page that way. */
export function PagerButton({ label, direction, isDisabled, onPress, accessibilityLabel }: Props) {
  const tone = isDisabled ? color.chevron : color.primary;
  const icon = <Icon name={direction === 'previous' ? 'chevronLeft' : 'chevronRight'} size={18} color={tone} />;
  return (
    <Pressable
      onPress={onPress}
      disabled={isDisabled}
      hitSlop={8}
      android_ripple={isDisabled ? undefined : RIPPLE}
      style={({ pressed }) => [styles.button, !isDisabled && styles.buttonOn, IOS && pressed && IOS_DIM]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${label} page`}
      accessibilityState={{ disabled: isDisabled }}
    >
      {direction === 'previous' && icon}
      <Text style={[styles.buttonLabel, { color: tone }]}>{label}</Text>
      {direction === 'next' && icon}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { ...PRESS_CLIP, minHeight: 48, minWidth: 96, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 14, borderRadius: radius.field, borderWidth: 1, borderColor: 'transparent' },
  buttonOn: { borderColor: color.line, backgroundColor: color.surface },
  buttonLabel: { fontFamily: font.eyebrow, fontSize: 14 },
});
