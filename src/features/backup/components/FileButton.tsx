import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE } from '@/theme/press';
import { color, font, radius } from '@/theme/theme';

type Props = {
  label: string;
  onPress: () => void;
  isDisabled?: boolean;
  /** Dimmed like a disabled button, for a control that is shown but cannot be used. */
  isOff?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
};

/** The small grey pill on the cloud card and each file: Upload now, Restore, Share. 34 pt tall, with hit area to 44. */
export function FileButton({ label, onPress, isDisabled = false, isOff = false, accessibilityLabel, accessibilityHint }: Props) {
  return (
    <Pressable
      android_ripple={RIPPLE}
      style={({ pressed }) => [styles.button, isOff && styles.off, PRESS_CLIP, IOS && pressed && IOS_DIM]}
      hitSlop={{ top: 5, bottom: 5 }}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isDisabled }}
      disabled={isDisabled}
      onPress={onPress}
    >
      <Text style={[styles.label, isOff && styles.labelOff]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { height: 34, paddingHorizontal: 14, borderRadius: radius.field, backgroundColor: color.rule, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.45 },
  label: { fontFamily: font.eyebrow, fontSize: 12.5, color: color.ink },
  labelOff: { color: color.inkMuted },
});
