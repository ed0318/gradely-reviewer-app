import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { IOS, IOS_DIM, PRESS_CLIP, RIPPLE, RIPPLE_ON_PRIMARY } from '@/theme/press';
import { color, font, radius } from '@/theme/theme';

export type ButtonVariant = 'primary' | 'outline' | 'quiet' | 'danger' | 'destructive';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  isBusy?: boolean;
  isDisabled?: boolean;
  /** Spoken instead of `label` when the label alone is unclear. */
  accessibilityLabel?: string;
  /** Spoken after the label, e.g. why the button is off. */
  accessibilityHint?: string;
  leading?: React.ReactNode;
  trailing?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
};

/**
 * The action buttons gradely-app draws on its screens and sheets, in one place.
 * - `primary`: navy, 52 high (pass `minHeight: 54` where gradely-app's is 54), label `font.eyebrow` 15.
 *   Not available = the same navy at 0.45 opacity, never a grey fill. Busy = a small spinner beside the label.
 * - `outline`: the sheets' secondary button, a 1.5 navy outline.
 * - `quiet`: plain text, 48 high.
 * - `danger`: gradely-app's destructive button, a 1 rust outline, 48 high.
 * - `destructive`: the solid rust, 54-high button gradely-app's hand-over uses for "Erase and continue".
 */
export function Button({ label, onPress, variant = 'primary', isBusy = false, isDisabled = false, accessibilityLabel, accessibilityHint, leading, trailing, style }: ButtonProps) {
  const isInactive = isDisabled || isBusy;
  const look = VARIANT_LOOKS[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={isInactive}
      hitSlop={variant === 'quiet' ? 6 : undefined}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: isInactive, busy: isBusy }}
      android_ripple={variant === 'primary' ? RIPPLE_ON_PRIMARY : RIPPLE}
      style={({ pressed }) => [styles.base, look.container, isInactive && styles.inactive, IOS && pressed && !isInactive && IOS_DIM, style]}
    >
      {isBusy && <ActivityIndicator size="small" color={look.labelColor} />}
      {leading}
      <Text style={[styles.label, { color: look.labelColor, fontSize: look.labelSize }]}>{label}</Text>
      {trailing}
    </Pressable>
  );
}

const VARIANT_LOOKS: Record<ButtonVariant, { container: ViewStyle; labelColor: string; labelSize: number }> = {
  primary: { container: { minHeight: 52, backgroundColor: color.primary }, labelColor: color.onPrimary, labelSize: 15 },
  outline: { container: { minHeight: 52, borderWidth: 1.5, borderColor: color.primary }, labelColor: color.primary, labelSize: 15 },
  quiet: { container: { minHeight: 48 }, labelColor: color.inkMuted, labelSize: 13.5 },
  danger: { container: { minHeight: 48, borderWidth: 1, borderColor: color.rust }, labelColor: color.rust, labelSize: 13.5 },
  destructive: { container: { minHeight: 54, backgroundColor: color.rust }, labelColor: color.onPrimary, labelSize: 15 },
};

const styles = StyleSheet.create({
  base: {
    ...PRESS_CLIP,
    flexDirection: 'row',
    gap: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.field,
    paddingHorizontal: 16,
  },
  inactive: { opacity: 0.45 },
  label: { fontFamily: font.eyebrow, textAlign: 'center' },
});
