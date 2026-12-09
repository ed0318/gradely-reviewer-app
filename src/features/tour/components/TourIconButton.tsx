import React from 'react';
import { Pressable } from 'react-native';
import { Icon } from '@/components/Icon';
import { color } from '@/theme/theme';
import { tourStyles as styles } from '../tourStyles';

/** A header icon on the card. 34 pt drawn, with hitSlop 8 on every side, so the touch target is 50 pt. */
export function TourIconButton({ name, label, onPress }: { name: 'close' | 'listView' | 'expandMore'; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} hitSlop={8} style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel={label}>
      <Icon name={name} size={20} color={color.inkMuted} />
    </Pressable>
  );
}
